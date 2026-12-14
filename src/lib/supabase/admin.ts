import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./env";

/**
 * Cliente com a chave secreta do Supabase (variável SUPABASE_SECRET_KEY, só no
 * servidor, nunca com NEXT_PUBLIC_). Ignora as regras de acesso: use só depois
 * de conferir que quem pediu é admin, e só para o que a chave publicável não faz
 * (criar contas no Supabase Auth).
 */
export function createAdminClient() {
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!chave) return null;
  return createClient(supabaseUrl, chave, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function chaveSecretaConfigurada() {
  return Boolean(process.env.SUPABASE_SECRET_KEY);
}
