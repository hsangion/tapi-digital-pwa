import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Papel = "aluno" | "professor" | "admin";

export type Usuario = {
  id: string;
  email: string;
  nome: string | null;
  papel: Papel;
};

/**
 * Camada de acesso aos dados: lê e valida a sessão e devolve o perfil.
 * Redireciona para /entrar se não houver sessão válida.
 */
export async function getUsuarioAtual(): Promise<Usuario> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/entrar");

  const { data: perfil } = await supabase
    .from("perfil")
    .select("nome, papel")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    id: claims.sub,
    email: (claims.email as string | undefined) ?? "",
    nome: perfil?.nome ?? null,
    papel: (perfil?.papel as Papel | undefined) ?? "aluno",
  };
}
