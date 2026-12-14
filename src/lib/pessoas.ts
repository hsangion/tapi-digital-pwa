import "server-only";
import type { Papel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Modalidade } from "@/lib/rotulos-turma";

export type Pessoa = {
  id: string;
  nome: string | null;
  email: string;
  papel: Papel;
  turmaAtiva: { nome: string; modalidade: Modalidade } | null;
  turmasComoProfessor: number;
};

/** Todas as pessoas cadastradas (só o admin enxerga todas, pelas regras de acesso). */
export async function listarPessoas(): Promise<Pessoa[]> {
  const supabase = await createClient();
  const [perfis, matriculas, turmas] = await Promise.all([
    supabase.from("perfil").select("id, nome, email, papel").order("nome", { nullsFirst: false }),
    supabase.from("matricula").select("aluno_id, modalidade, turma(nome)").eq("status", "ativa"),
    supabase.from("turma").select("professor_id").eq("ativa", true),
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

  return (perfis.data ?? []).map((p) => ({
    id: p.id,
    nome: p.nome,
    email: p.email,
    papel: p.papel,
    turmaAtiva: turmaDoAluno.get(p.id) ?? null,
    turmasComoProfessor: turmasPorProfessor.get(p.id) ?? 0,
  }));
}
