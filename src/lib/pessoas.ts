import "server-only";
import type { Papel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Modalidade } from "@/lib/rotulos-turma";

export type Pessoa = {
  id: string;
  nome: string | null;
  email: string;
  /** Papéis ativos na academia. */
  papeis: Papel[];
  turmaAtiva: { nome: string; modalidade: Modalidade } | null;
  turmasComoProfessor: number;
};

const ORDEM: Papel[] = ["admin", "professor", "aluno"];

/** Pessoas com algum papel na academia (só o admin enxerga todas, pelas regras de acesso). */
export async function listarPessoas(academiaId: string): Promise<Pessoa[]> {
  const supabase = await createClient();
  const [membros, matriculas, turmas] = await Promise.all([
    supabase
      .from("membro_academia")
      .select("perfil_id, papel, ativo, perfil!perfil_id(nome, email)")
      .eq("academia_id", academiaId),
    supabase
      .from("matricula")
      .select("aluno_id, modalidade, turma(nome)")
      .eq("academia_id", academiaId)
      .eq("status", "ativa"),
    supabase.from("turma").select("professor_id").eq("academia_id", academiaId).eq("ativa", true),
  ]);

  const turmaDoAluno = new Map<string, { nome: string; modalidade: Modalidade }>();
  for (const m of matriculas.data ?? []) {
    const turma = Array.isArray(m.turma) ? m.turma[0] : m.turma;
    if (turma) turmaDoAluno.set(m.aluno_id, { nome: turma.nome, modalidade: m.modalidade });
  }
  const turmasPorProfessor = new Map<string, number>();
  for (const t of turmas.data ?? []) {
    turmasPorProfessor.set(t.professor_id, (turmasPorProfessor.get(t.professor_id) ?? 0) + 1);
  }

  const pessoas = new Map<string, Pessoa>();
  for (const m of membros.data ?? []) {
    const perfil = Array.isArray(m.perfil) ? m.perfil[0] : m.perfil;
    if (!perfil) continue;
    let p = pessoas.get(m.perfil_id);
    if (!p) {
      p = {
        id: m.perfil_id,
        nome: perfil.nome,
        email: perfil.email,
        papeis: [],
        turmaAtiva: turmaDoAluno.get(m.perfil_id) ?? null,
        turmasComoProfessor: turmasPorProfessor.get(m.perfil_id) ?? 0,
      };
      pessoas.set(m.perfil_id, p);
    }
    if (m.ativo) p.papeis.push(m.papel as Papel);
  }

  return [...pessoas.values()]
    .map((p) => ({ ...p, papeis: ORDEM.filter((papel) => p.papeis.includes(papel)) }))
    .sort((a, b) => (a.nome ?? a.email).localeCompare(b.nome ?? b.email, "pt-BR"));
}
