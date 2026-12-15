"use server";

import { refresh } from "next/cache";
import { exigirPapel, type Papel } from "@/lib/auth";
import { MODALIDADES, type Modalidade } from "@/lib/rotulos-turma";
import { createAdminClient } from "@/lib/supabase/admin";

export type EstadoCadastro = { ok: boolean; mensagem: string | null };

const PAPEIS_VALIDOS: Papel[] = ["aluno", "professor", "admin"];
const ERRO_GENERICO = "Não foi possível salvar agora. Confira sua conexão e tente de novo.";

/** Admin na academia em uso (as regras do banco conferem de novo). */
function clienteDoAdmin() {
  return exigirPapel(["admin"]);
}

/**
 * Cadastra uma pessoa: cria a conta de login (sem enviar e-mail) já com a academia e os
 * papéis (o banco grava os papéis ao criar a conta) e, se pedido, matricula numa turma.
 * Depois a pessoa entra pelo app com o e-mail.
 */
export async function cadastrarPessoa(_: EstadoCadastro, form: FormData): Promise<EstadoCadastro> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const nome = String(form.get("nome") ?? "").trim().slice(0, 120);
  const papeis = PAPEIS_VALIDOS.filter((p) => form.getAll("papeis").includes(p));
  const turmaId = papeis.includes("aluno") ? String(form.get("turma_id") ?? "") : "";
  const modalidade = String(form.get("modalidade") ?? "") as Modalidade;

  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, mensagem: "Digite um e-mail válido." };
  if (nome.length < 2) return { ok: false, mensagem: "Digite o nome da pessoa." };
  if (papeis.length === 0) return { ok: false, mensagem: "Marque pelo menos um papel." };
  if (turmaId && !(modalidade in MODALIDADES)) return { ok: false, mensagem: "Escolha a modalidade." };

  const { supabase, id, academiaId } = await clienteDoAdmin();
  const admin = createAdminClient();
  if (!admin) {
    return { ok: false, mensagem: "Falta configurar a chave secreta do Supabase na Vercel (veja o aviso acima)." };
  }

  const { data: criado, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { nome },
    // app_metadata só o servidor define: a pessoa não consegue mudar a própria academia nem os papéis.
    app_metadata: { academia_id: academiaId, papeis, criado_por: id },
  });
  if (error || !criado.user) {
    if (error?.code === "email_exists" || error?.code === "user_already_exists") {
      return {
        ok: false,
        mensagem:
          "Já existe uma conta com este e-mail. Se ela está na lista abaixo, marque os papéis lá. Se não está, fale com o dono da plataforma.",
      };
    }
    return { ok: false, mensagem: ERRO_GENERICO };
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

/** Liga ou desliga um papel de uma pessoa na academia (o papel nunca é apagado, só desligado). */
export async function alterarPapel(entrada: {
  pessoaId: string;
  papel: Papel;
  ativo: boolean;
}): Promise<{ ok: boolean; erro?: string }> {
  if (!PAPEIS_VALIDOS.includes(entrada.papel)) return { ok: false, erro: "Papel inválido." };
  const { supabase, id, academiaId } = await clienteDoAdmin();
  if (entrada.pessoaId === id && entrada.papel === "admin" && !entrada.ativo) {
    return { ok: false, erro: "Você não pode tirar o seu próprio acesso de admin." };
  }

  if (!entrada.ativo) {
    const { count } = await supabase
      .from("membro_academia")
      .select("papel", { count: "exact", head: true })
      .eq("academia_id", academiaId)
      .eq("perfil_id", entrada.pessoaId)
      .eq("ativo", true)
      .neq("papel", entrada.papel);
    if (!count) return { ok: false, erro: "A pessoa precisa ter pelo menos um papel." };
  }

  const chave = { academia_id: academiaId, perfil_id: entrada.pessoaId, papel: entrada.papel };
  const { data: alterados, error } = await supabase
    .from("membro_academia")
    .update({ ativo: entrada.ativo })
    .match(chave)
    .select("papel");

  let erro = error;
  if (!erro && entrada.ativo && !alterados?.length) {
    // Papel novo para esta pessoa: cria a linha.
    ({ error: erro } = await supabase.from("membro_academia").insert(chave));
  }
  if (erro) {
    // Mensagens dos gatilhos do banco (ex.: professor com turmas ativas).
    if (erro.code === "42501" && erro.message && !erro.message.includes("row-level security")) {
      return { ok: false, erro: erro.message };
    }
    return { ok: false, erro: ERRO_GENERICO };
  }
  refresh();
  return { ok: true };
}
