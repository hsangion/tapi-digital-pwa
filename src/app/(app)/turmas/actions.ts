"use server";

import { refresh } from "next/cache";
import { exigirPapel } from "@/lib/auth";
import { MODALIDADES, STATUS_MATRICULA, type Modalidade, type StatusMatricula } from "@/lib/rotulos-turma";

export type EstadoFormulario = { ok: boolean; mensagem: string | null };

const ERRO_GENERICO = "Não foi possível salvar agora. Confira sua conexão e tente de novo.";

function modalidadeValida(valor: unknown): valor is Modalidade {
  return typeof valor === "string" && valor in MODALIDADES;
}

/** Professor ou admin na academia em uso (as regras do banco conferem de novo). */
function clienteDaEquipe() {
  return exigirPapel(["professor", "admin"]);
}

/** "" = turma sem método (só acompanhamento). */
function metodoDoFormulario(valor: FormDataEntryValue | null): string | null {
  const texto = String(valor ?? "");
  return /^[0-9a-f-]{36}$/i.test(texto) ? texto : null;
}

/** T6 · cria uma turma. O professor cria para si; o admin escolhe o professor. */
export async function criarTurma(_: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const nome = String(form.get("nome") ?? "").trim();
  const modalidade = form.get("modalidade");
  if (nome.length < 2 || nome.length > 80) return { ok: false, mensagem: "Dê um nome de 2 a 80 letras à turma." };
  if (!modalidadeValida(modalidade)) return { ok: false, mensagem: "Escolha a modalidade da turma." };

  const { supabase, id, admin, academiaId } = await clienteDaEquipe();
  const professorId = admin ? String(form.get("professor_id") || id) : id;
  const { error } = await supabase.from("turma").insert({
    nome,
    modalidade,
    professor_id: professorId,
    academia_id: academiaId,
    metodo_id: metodoDoFormulario(form.get("metodo_id")),
  });
  if (error) return { ok: false, mensagem: ERRO_GENERICO };
  refresh();
  return { ok: true, mensagem: `Turma "${nome}" criada.` };
}

/** T6 · matricula um aluno que já tem conta, pelo e-mail. */
export async function matricularAluno(_: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const turmaId = String(form.get("turma_id") ?? "");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const modalidade = form.get("modalidade");
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, mensagem: "Digite um e-mail válido." };
  if (!modalidadeValida(modalidade)) return { ok: false, mensagem: "Escolha a modalidade do aluno." };

  const { supabase } = await clienteDaEquipe();
  const { error } = await supabase.rpc("matricular_por_email", {
    turma: turmaId,
    email_aluno: email,
    modalidade_aluno: modalidade,
  });
  if (error) {
    if (error.code === "P0002") {
      return {
        ok: false,
        mensagem:
          "Não há conta com este e-mail nesta academia. Peça a um administrador para cadastrar o aluno e tente de novo.",
      };
    }
    if (error.code === "23505") return { ok: false, mensagem: "Este aluno já está nesta turma." };
    if (error.code === "42501") return { ok: false, mensagem: error.message };
    return { ok: false, mensagem: ERRO_GENERICO };
  }
  refresh();
  return { ok: true, mensagem: `${email} matriculado.` };
}

/** T6 · muda a modalidade ou a situação de uma matrícula. */
export async function alterarMatricula(entrada: {
  matriculaId: string;
  modalidade?: Modalidade;
  status?: StatusMatricula;
}): Promise<{ ok: boolean; erro?: string }> {
  const mudancas: { modalidade?: Modalidade; status?: StatusMatricula; fim?: string | null } = {};
  if (entrada.modalidade !== undefined) {
    if (!modalidadeValida(entrada.modalidade)) return { ok: false, erro: "Modalidade inválida." };
    mudancas.modalidade = entrada.modalidade;
  }
  if (entrada.status !== undefined) {
    if (!(entrada.status in STATUS_MATRICULA)) return { ok: false, erro: "Situação inválida." };
    mudancas.status = entrada.status;
    mudancas.fim = entrada.status === "encerrada" ? new Date().toISOString().slice(0, 10) : null;
  }

  const { supabase } = await clienteDaEquipe();
  const { error } = await supabase.from("matricula").update(mudancas).eq("id", entrada.matriculaId);
  if (error) {
    // Reativar falha se o aluno já tem outra matrícula ativa.
    if (error.code === "23505") return { ok: false, erro: "Este aluno já tem outra matrícula ativa." };
    return { ok: false, erro: ERRO_GENERICO };
  }
  refresh();
  return { ok: true };
}

/** Libera o treino de quem marcou risco no questionário de saúde (depois da avaliação médica). */
export async function liberarTreino(questionarioId: number): Promise<{ ok: boolean; erro?: string }> {
  const { supabase, id } = await clienteDaEquipe();
  const { error } = await supabase
    .from("questionario_saude")
    .update({ liberado_por: id, liberado_em: new Date().toISOString() })
    .eq("id", questionarioId);
  if (error) return { ok: false, erro: ERRO_GENERICO };
  refresh();
  return { ok: true };
}

/** Arquiva ou reativa a turma e troca o método; o admin também troca o professor responsável. */
export async function alterarTurma(entrada: {
  turmaId: string;
  ativa?: boolean;
  professorId?: string;
  /** null = sem método. */
  metodoId?: string | null;
}): Promise<{ ok: boolean; erro?: string }> {
  const { supabase, admin } = await clienteDaEquipe();
  const mudancas: { ativa?: boolean; professor_id?: string; metodo_id?: string | null } = {};
  if (typeof entrada.ativa === "boolean") mudancas.ativa = entrada.ativa;
  if (entrada.metodoId !== undefined) mudancas.metodo_id = metodoDoFormulario(entrada.metodoId);
  if (entrada.professorId) {
    if (!admin) return { ok: false, erro: "Só o admin troca o professor da turma." };
    mudancas.professor_id = entrada.professorId;
  }
  const { error } = await supabase.from("turma").update(mudancas).eq("id", entrada.turmaId);
  if (error) return { ok: false, erro: ERRO_GENERICO };
  refresh();
  return { ok: true };
}
