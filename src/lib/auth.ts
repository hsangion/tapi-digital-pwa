import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Papel = "aluno" | "professor" | "admin";

/** Como a pessoa está usando o app agora: como aluno (Minha jornada) ou como equipe (Meus alunos). */
export type Modo = "aluno" | "equipe";

export type Academia = { id: string; nome: string; slug: string };

export type Usuario = {
  id: string;
  email: string;
  nome: string | null;
  /** Academia em uso (a primeira da pessoa, ou a escolhida no Perfil). Nula só para quem não tem papel em nenhuma. */
  academia: Academia | null;
  /** Todas as academias em que a pessoa tem algum papel ativo. */
  academias: Academia[];
  /** Papéis ativos da pessoa na academia em uso. */
  papeis: Papel[];
  modo: Modo;
  /** Quem é aluno e também professor/admin pode alternar entre Minha jornada e Meus alunos. */
  podeTrocarModo: boolean;
  /**
   * Papel efetivo no modo atual, para as telas decidirem o que mostrar:
   * no modo aluno é sempre "aluno"; no modo equipe, "admin" ou "professor".
   */
  papel: Papel;
};

export const COOKIE_MODO = "ms_modo";
export const COOKIE_ACADEMIA = "ms_academia";

const ORDEM: Papel[] = ["admin", "professor", "aluno"];

export function temPapelDeEquipe(papeis: Papel[]) {
  return papeis.includes("professor") || papeis.includes("admin");
}

/**
 * Camada de acesso aos dados: lê e valida a sessão e devolve o perfil, a academia em uso
 * e os papéis da pessoa nela. Redireciona para /entrar se não houver sessão válida.
 * Lido uma vez por requisição.
 */
export const getUsuarioAtual = cache(async (): Promise<Usuario> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/entrar");

  const [{ data: perfil }, { data: membros }, cookieStore] = await Promise.all([
    supabase.from("perfil").select("nome").eq("id", claims.sub).maybeSingle(),
    supabase
      .from("membro_academia")
      .select("papel, criado_em, academia(id, nome, slug, ativa)")
      .eq("perfil_id", claims.sub)
      .eq("ativo", true)
      .order("criado_em"),
    cookies(),
  ]);

  const academias: Academia[] = [];
  const papeisPorAcademia = new Map<string, Papel[]>();
  for (const m of membros ?? []) {
    const a = Array.isArray(m.academia) ? m.academia[0] : m.academia;
    if (!a?.ativa) continue;
    if (!papeisPorAcademia.has(a.id)) {
      papeisPorAcademia.set(a.id, []);
      academias.push({ id: a.id, nome: a.nome, slug: a.slug });
    }
    papeisPorAcademia.get(a.id)!.push(m.papel as Papel);
  }

  const escolhida = cookieStore.get(COOKIE_ACADEMIA)?.value;
  const academia = academias.find((a) => a.id === escolhida) ?? academias[0] ?? null;
  const papeis = academia
    ? ORDEM.filter((p) => papeisPorAcademia.get(academia.id)!.includes(p))
    : [];

  const equipe = temPapelDeEquipe(papeis);
  const podeTrocarModo = equipe && papeis.includes("aluno");
  const modoCookie = cookieStore.get(COOKIE_MODO)?.value;
  const modo: Modo = !equipe ? "aluno" : podeTrocarModo && modoCookie === "aluno" ? "aluno" : "equipe";
  const papel: Papel = modo === "aluno" ? "aluno" : papeis.includes("admin") ? "admin" : "professor";

  return {
    id: claims.sub,
    email: (claims.email as string | undefined) ?? "",
    nome: perfil?.nome ?? null,
    academia,
    academias,
    papeis,
    modo,
    podeTrocarModo,
    papel,
  };
});

/**
 * Para ações do servidor: confere, pelo banco, que a pessoa tem um dos papéis pedidos na
 * academia em uso (vale o papel real, não o modo escolhido). As regras do banco conferem de novo.
 */
export async function exigirPapel(aceitos: Papel[]) {
  const usuario = await getUsuarioAtual();
  if (!usuario.academia || !usuario.papeis.some((p) => aceitos.includes(p))) throw new Error("Sem permissão");
  const supabase = await createClient();
  return {
    supabase,
    usuario,
    id: usuario.id,
    academiaId: usuario.academia.id,
    admin: usuario.papeis.includes("admin"),
  };
}
