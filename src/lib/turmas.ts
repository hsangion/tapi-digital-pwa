import "server-only";
import { createClient } from "@/lib/supabase/server";
import { VERSAO_TERMOS } from "@/lib/diagnostico";

import type { Modalidade, StatusMatricula } from "@/lib/rotulos-turma";

export { MODALIDADES, STATUS_MATRICULA, type Modalidade, type StatusMatricula } from "@/lib/rotulos-turma";

export type ResumoTurma = {
  id: string;
  nome: string;
  modalidade: Modalidade;
  metodoNome: string | null;
  ativa: boolean;
  professorNome: string | null;
  alunosAtivos: number;
};

function umSo<T>(valor: T | T[] | null | undefined): T | null {
  return (Array.isArray(valor) ? valor[0] : valor) ?? null;
}

/** Turmas da academia que a pessoa logada pode ver: as próprias (professor) ou todas (admin). */
export async function listarTurmas(academiaId: string): Promise<ResumoTurma[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("turma")
    .select("id, nome, modalidade, ativa, professor:perfil(nome, email), metodo(nome), matricula(status)")
    .eq("academia_id", academiaId)
    .order("ativa", { ascending: false })
    .order("nome");

  return (data ?? []).map((t) => {
    const professor = Array.isArray(t.professor) ? t.professor[0] : t.professor;
    const matriculas: { status: StatusMatricula }[] = t.matricula ?? [];
    return {
      id: t.id,
      nome: t.nome,
      modalidade: t.modalidade,
      metodoNome: umSo(t.metodo)?.nome ?? null,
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
  metodoId: string | null;
  metodoNome: string | null;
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
      "id, nome, modalidade, ativa, academia_id, professor_id, metodo_id, metodo(nome), professor:perfil(nome, email), matricula(id, aluno_id, modalidade, status, inicio, aluno:perfil(nome, email))",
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
        supabase
          .from("aceite_termos")
          .select("aluno_id")
          .eq("academia_id", t.academia_id)
          .eq("versao", VERSAO_TERMOS)
          .in("aluno_id", ids),
        supabase
          .from("questionario_saude")
          .select("id, aluno_id, risco, liberado_em")
          .eq("academia_id", t.academia_id)
          .in("aluno_id", ids)
          .order("respondido_em", { ascending: false }),
        supabase
          .from("avaliacao_vitalidade")
          .select("aluno_id")
          .eq("academia_id", t.academia_id)
          .not("concluida_em", "is", null)
          .in("aluno_id", ids),
        supabase
          .from("roda_performance")
          .select("aluno_id")
          .eq("academia_id", t.academia_id)
          .eq("mes_jornada", 0)
          .in("aluno_id", ids),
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
    metodoId: t.metodo_id,
    metodoNome: umSo(t.metodo)?.nome ?? null,
    ativa: t.ativa,
    professorId: t.professor_id,
    professorNome: professor?.nome ?? professor?.email ?? null,
    alunos,
  };
}

/** Para o admin escolher o professor de uma turma: quem é professor ou admin na academia. */
export async function listarProfessores(academiaId: string): Promise<{ id: string; nome: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("membro_academia")
    .select("perfil_id, perfil!perfil_id(nome, email)")
    .eq("academia_id", academiaId)
    .eq("ativo", true)
    .in("papel", ["professor", "admin"]);
  const porId = new Map<string, string>();
  for (const m of data ?? []) {
    const p = umSo(m.perfil);
    if (p) porId.set(m.perfil_id, p.nome ?? p.email);
  }
  return [...porId].map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export type Metodo = { id: string; nome: string; nomeCompleto: string | null };

/** Métodos liberados para a academia (hoje, o T.A.P.I.). */
export async function listarMetodos(academiaId: string): Promise<Metodo[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("academia_metodo")
    .select("metodo(id, nome, nome_completo, ativo)")
    .eq("academia_id", academiaId)
    .eq("ativo", true);
  return (data ?? [])
    .map((am) => umSo(am.metodo))
    .filter((m): m is NonNullable<typeof m> => Boolean(m?.ativo))
    .map((m) => ({ id: m.id, nome: m.nome, nomeCompleto: m.nome_completo }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export type MeuProfessor = {
  professorNome: string | null;
  turmaNome: string;
  modalidade: Modalidade;
  metodoNome: string | null;
};

/** Professor, turma, modalidade e método da matrícula ativa do aluno logado nesta academia. */
export async function getMeuProfessor(academiaId: string | null): Promise<MeuProfessor | null> {
  if (!academiaId) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("meu_professor", { academia_alvo: academiaId }).maybeSingle<{
    professor_nome: string | null;
    turma_nome: string;
    modalidade: Modalidade;
    metodo_nome: string | null;
  }>();
  if (!data) return null;
  return {
    professorNome: data.professor_nome,
    turmaNome: data.turma_nome,
    modalidade: data.modalidade,
    metodoNome: data.metodo_nome,
  };
}
