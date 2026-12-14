import "server-only";
import { createClient } from "@/lib/supabase/server";
import { VERSAO_TERMOS } from "@/lib/diagnostico";

import type { Modalidade, StatusMatricula } from "@/lib/rotulos-turma";

export { MODALIDADES, STATUS_MATRICULA, type Modalidade, type StatusMatricula } from "@/lib/rotulos-turma";

export type ResumoTurma = {
  id: string;
  nome: string;
  modalidade: Modalidade;
  ativa: boolean;
  professorNome: string | null;
  alunosAtivos: number;
};

/** Turmas que a pessoa logada pode ver: as próprias (professor) ou todas (admin). */
export async function listarTurmas(): Promise<ResumoTurma[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("turma")
    .select("id, nome, modalidade, ativa, professor:perfil(nome, email), matricula(status)")
    .order("ativa", { ascending: false })
    .order("nome");

  return (data ?? []).map((t) => {
    const professor = Array.isArray(t.professor) ? t.professor[0] : t.professor;
    const matriculas: { status: StatusMatricula }[] = t.matricula ?? [];
    return {
      id: t.id,
      nome: t.nome,
      modalidade: t.modalidade,
      ativa: t.ativa,
      professorNome: professor?.nome ?? professor?.email ?? null,
      alunosAtivos: matriculas.filter((m) => m.status !== "encerrada").length,
    };
  });
}

export type AlunoDaTurma = {
  matriculaId: string;
  alunoId: string;
  nome: string | null;
  email: string;
  modalidade: Modalidade;
  status: StatusMatricula;
  inicio: string;
  etapa: "boas-vindas" | "diagnostico" | "em-jornada";
  aguardaLiberacao: boolean;
  questionarioId: number | null;
};

export type DetalheTurma = {
  id: string;
  nome: string;
  modalidade: Modalidade;
  ativa: boolean;
  professorId: string;
  professorNome: string | null;
  alunos: AlunoDaTurma[];
};

/** Turma com seus alunos e onde cada um está na jornada. */
export async function getTurma(id: string): Promise<DetalheTurma | null> {
  const supabase = await createClient();
  const { data: t } = await supabase
    .from("turma")
    .select(
      "id, nome, modalidade, ativa, professor_id, professor:perfil(nome, email), matricula(id, aluno_id, modalidade, status, inicio, aluno:perfil(nome, email))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!t) return null;

  const matriculas: {
    id: string;
    aluno_id: string;
    modalidade: Modalidade;
    status: StatusMatricula;
    inicio: string;
    aluno: { nome: string | null; email: string } | { nome: string | null; email: string }[] | null;
  }[] = t.matricula ?? [];
  const ids = matriculas.map((m) => m.aluno_id);

  const [aceites, saude, vitalidades, rodas] = ids.length
    ? await Promise.all([
        supabase.from("aceite_termos").select("aluno_id").eq("versao", VERSAO_TERMOS).in("aluno_id", ids),
        supabase
          .from("questionario_saude")
          .select("id, aluno_id, risco, liberado_em")
          .in("aluno_id", ids)
          .order("respondido_em", { ascending: false }),
        supabase.from("avaliacao_vitalidade").select("aluno_id").not("concluida_em", "is", null).in("aluno_id", ids),
        supabase.from("roda_performance").select("aluno_id").eq("mes_jornada", 0).in("aluno_id", ids),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const comAceite = new Set((aceites.data ?? []).map((a) => a.aluno_id));
  const comVitalidade = new Set((vitalidades.data ?? []).map((v) => v.aluno_id));
  const comRoda = new Set((rodas.data ?? []).map((r) => r.aluno_id));
  // O questionário mais recente de cada aluno (a lista vem do mais novo para o mais antigo).
  const ultimoQuestionario = new Map<string, { id: number; risco: boolean; liberado_em: string | null }>();
  for (const q of saude.data ?? []) {
    if (!ultimoQuestionario.has(q.aluno_id)) ultimoQuestionario.set(q.aluno_id, q);
  }

  const ordemStatus: Record<StatusMatricula, number> = { ativa: 0, pausada: 1, encerrada: 2 };
  const alunos: AlunoDaTurma[] = matriculas
    .map((m) => {
      const aluno = Array.isArray(m.aluno) ? m.aluno[0] : m.aluno;
      const q = ultimoQuestionario.get(m.aluno_id);
      const boasVindasFeitas = comAceite.has(m.aluno_id) && Boolean(q);
      const diagnosticoFeito = comVitalidade.has(m.aluno_id) && comRoda.has(m.aluno_id);
      return {
        matriculaId: m.id,
        alunoId: m.aluno_id,
        nome: aluno?.nome ?? null,
        email: aluno?.email ?? "Aluno agora com outro professor",
        modalidade: m.modalidade,
        status: m.status,
        inicio: m.inicio,
        etapa: !boasVindasFeitas ? "boas-vindas" : !diagnosticoFeito ? "diagnostico" : "em-jornada",
        aguardaLiberacao: Boolean(q?.risco && !q.liberado_em),
        questionarioId: q?.id ?? null,
      } satisfies AlunoDaTurma;
    })
    .sort(
      (a, b) =>
        ordemStatus[a.status] - ordemStatus[b.status] ||
        (a.nome ?? a.email).localeCompare(b.nome ?? b.email, "pt-BR"),
    );

  const professor = Array.isArray(t.professor) ? t.professor[0] : t.professor;
  return {
    id: t.id,
    nome: t.nome,
    modalidade: t.modalidade,
    ativa: t.ativa,
    professorId: t.professor_id,
    professorNome: professor?.nome ?? professor?.email ?? null,
    alunos,
  };
}

/** Para o admin escolher o professor de uma turma. */
export async function listarProfessores(): Promise<{ id: string; nome: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("perfil")
    .select("id, nome, email")
    .in("papel", ["professor", "admin"])
    .order("nome");
  return (data ?? []).map((p) => ({ id: p.id, nome: p.nome ?? p.email }));
}

export type MeuProfessor = { professorNome: string | null; turmaNome: string; modalidade: Modalidade };

/** Professor, turma e modalidade da matrícula ativa do aluno logado. */
export async function getMeuProfessor(): Promise<MeuProfessor | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("meu_professor").maybeSingle<{
    professor_nome: string | null;
    turma_nome: string;
    modalidade: Modalidade;
  }>();
  if (!data) return null;
  return { professorNome: data.professor_nome, turmaNome: data.turma_nome, modalidade: data.modalidade };
}
