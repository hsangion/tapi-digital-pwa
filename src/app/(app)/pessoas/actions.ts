"use server";

import { refresh } from "next/cache";
import type { Papel } from "@/lib/auth";
import { MODALIDADES, type Modalidade } from "@/lib/rotulos-turma";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type EstadoCadastro = { ok: boolean; mensagem: string | null };

const PAPEIS_VALIDOS: Papel[] = ["aluno", "professor", "admin"];
const ERRO_GENERICO = "Não foi possível salvar agora. Confira sua conexão e tente de novo.";

/** Confere, pela sessão e pelo banco, que quem chamou é admin. */
async function clienteDoAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) throw new Error("Sessão expirada");
  const { data: perfil } = await supabase.from("perfil").select("papel").eq("id", id).maybeSingle();
  if (perfil?.papel !== "admin") throw new Error("Sem permissão");
  return { supabase, id };
}

/**
 * Cadastra uma pessoa: cria a conta de login (sem enviar e-mail), define o papel
 * e, se pedido, matricula numa turma. Depois a pessoa entra pelo app com o e-mail.
 */
export async function cadastrarPessoa(_: EstadoCadastro, form: FormData): Promise<EstadoCadastro> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const nome = String(form.get("nome") ?? "").trim().slice(0, 120);
  const papel = String(form.get("papel") ?? "aluno") as Papel;
  const turmaId = String(form.get("turma_id") ?? "");
  const modalidade = String(form.get("modalidade") ?? "") as Modalidade;

  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, mensagem: "Digite um e-mail válido." };
  if (nome.length < 2) return { ok: false, mensagem: "Digite o nome da pessoa." };
  if (!PAPEIS_VALIDOS.includes(papel)) return { ok: false, mensagem: "Escolha o papel." };
  if (turmaId && !(modalidade in MODALIDADES)) return { ok: false, mensagem: "Escolha a modalidade." };

  const { supabase } = await clienteDoAdmin();
  const admin = createAdminClient();
  if (!admin) {
    return { ok: false, mensagem: "Falta configurar a chave secreta do Supabase na Vercel (veja o aviso acima)." };
  }

  const { data: criado, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { nome },
  });
  if (error || !criado.user) {
    if (error?.code === "email_exists" || error?.code === "user_already_exists") {
      return { ok: false, mensagem: "Já existe uma conta com este e-mail. Ela está na lista abaixo." };
    }
    return { ok: false, mensagem: ERRO_GENERICO };
  }

  // O perfil é criado pelo banco junto com a conta; aqui só ajustamos o papel.
  if (papel !== "aluno") {
    const { error: erroPapel } = await supabase.from("perfil").update({ papel }).eq("id", criado.user.id);
    if (erroPapel) return { ok: false, mensagem: `Conta criada, mas o papel não foi salvo. Ajuste na lista abaixo.` };
  }

  if (turmaId) {
    const { error: erroMatricula } = await supabase.rpc("matricular_por_email", {
      turma: turmaId,
      email_aluno: email,
      modalidade_aluno: modalidade,
    });
    if (erroMatricula) {
      refresh();
      return { ok: false, mensagem: "Conta criada, mas a matrícula falhou. Matricule pela tela da turma." };
    }
  }

  refresh();
  return {
    ok: true,
    mensagem: `${nome} cadastrado. Para entrar, basta abrir o app e pedir o link de acesso com ${email}.`,
  };
}

/** Troca o papel de uma pessoa (aluno, professor, admin). */
export async function trocarPapel(entrada: { pessoaId: string; papel: Papel }): Promise<{ ok: boolean; erro?: string }> {
  if (!PAPEIS_VALIDOS.includes(entrada.papel)) return { ok: false, erro: "Papel inválido." };
  const { supabase, id } = await clienteDoAdmin();
  if (entrada.pessoaId === id && entrada.papel !== "admin") {
    return { ok: false, erro: "Você não pode tirar o seu próprio acesso de admin." };
  }
  if (entrada.papel === "aluno") {
    const { count } = await supabase
      .from("turma")
      .select("id", { count: "exact", head: true })
      .eq("professor_id", entrada.pessoaId)
      .eq("ativa", true);
    if (count) {
      return { ok: false, erro: "Esta pessoa é professora de turmas ativas. Passe as turmas para outro professor antes." };
    }
  }
  const { error } = await supabase.from("perfil").update({ papel: entrada.papel }).eq("id", entrada.pessoaId);
  if (error) return { ok: false, erro: ERRO_GENERICO };
  refresh();
  return { ok: true };
}
