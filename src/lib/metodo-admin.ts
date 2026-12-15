import "server-only";
import { createClient } from "@/lib/supabase/server";
import type {
  ConteudoCheckinRapido,
  ConteudoCheckinSemanal,
  ConteudoDiario,
  Etapa,
  Instrumento,
  Pratica,
  TipoInstrumento,
} from "@/lib/metodo-conteudo";
import { COLUNAS_PRATICA, etapaDaLinha, praticaDaLinha } from "@/lib/rotina";
import { listarMetodos, listarProfessores, type Metodo } from "@/lib/turmas";

/** Métodos liberados para a academia que a pessoa logada pode editar. */
export async function listarMetodosEditaveis(academiaId: string): Promise<Metodo[]> {
  const supabase = await createClient();
  const metodos = await listarMetodos(academiaId);
  const pode = await Promise.all(
    metodos.map((m) => supabase.rpc("pode_editar_metodo", { metodo_alvo: m.id }).then((r) => r.data === true)),
  );
  return metodos.filter((_, i) => pode[i]);
}

export type ConteudoMetodo = {
  metodo: { id: string; nome: string; duracaoSemanas: number };
  administra: boolean;
  etapas: Etapa[];
  instrumentos: Partial<{
    diario: Instrumento<ConteudoDiario>;
    checkin_rapido: Instrumento<ConteudoCheckinRapido>;
    checkin_semanal: Instrumento<ConteudoCheckinSemanal>;
  }>;
  praticas: Pratica[];
  editores: { id: string; nome: string }[];
  /** Equipe da academia que pode ser convidada a editar (só para quem administra o método). */
  convidaveis: { id: string; nome: string }[];
};

/** Tudo o que a tela Método mostra. Nulo se a pessoa não pode editar este método. */
export async function getConteudoMetodo(metodoId: string, academiaId: string): Promise<ConteudoMetodo | null> {
  const supabase = await createClient();
  const [{ data: pode }, { data: administra }] = await Promise.all([
    supabase.rpc("pode_editar_metodo", { metodo_alvo: metodoId }),
    supabase.rpc("administra_metodo", { metodo_alvo: metodoId }),
  ]);
  if (pode !== true) return null;

  const [metodo, etapas, instrumentos, praticas, editores, equipe] = await Promise.all([
    supabase.from("metodo").select("id, nome, duracao_semanas").eq("id", metodoId).maybeSingle(),
    supabase
      .from("metodo_etapa")
      .select("id, ordem, nome, descricao, semana_inicio, semana_fim, provisorio")
      .eq("metodo_id", metodoId)
      .order("ordem"),
    supabase.from("metodo_instrumento").select("id, tipo, nome, introducao, conteudo, provisorio").eq("metodo_id", metodoId),
    supabase.from("pratica").select(COLUNAS_PRATICA).eq("metodo_id", metodoId).order("semana_liberacao").order("ordem"),
    supabase.from("metodo_editor").select("perfil_id, perfil!perfil_id(nome, email)").eq("metodo_id", metodoId),
    administra === true ? listarProfessores(academiaId) : Promise.resolve([]),
  ]);
  if (!metodo.data) return null;

  const porTipo: ConteudoMetodo["instrumentos"] = {};
  for (const i of instrumentos.data ?? []) {
    (porTipo as Record<string, unknown>)[i.tipo as TipoInstrumento] = i;
  }
  const listaEditores = (editores.data ?? []).map((e) => {
    const p = Array.isArray(e.perfil) ? e.perfil[0] : e.perfil;
    return { id: e.perfil_id as string, nome: p?.nome ?? p?.email ?? "Pessoa" };
  });
  const jaEditores = new Set(listaEditores.map((e) => e.id));

  return {
    metodo: { id: metodo.data.id, nome: metodo.data.nome, duracaoSemanas: metodo.data.duracao_semanas },
    administra: administra === true,
    etapas: (etapas.data ?? []).map(etapaDaLinha),
    instrumentos: porTipo,
    praticas: (praticas.data ?? []).map(praticaDaLinha),
    editores: listaEditores,
    convidaveis: equipe.filter((p) => !jaEditores.has(p.id)),
  };
}
