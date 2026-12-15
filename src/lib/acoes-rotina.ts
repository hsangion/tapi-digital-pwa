"use server";

import { refresh } from "next/cache";
import { exigirPapel, getUsuarioAtual } from "@/lib/auth";
import { LIMITE_RESPOSTA, type Pergunta, type Resposta } from "@/lib/metodo-conteudo";
import {
  getCheckinSemanalInstrumento,
  getDiarioInstrumento,
  getJornada,
} from "@/lib/rotina";
import { createClient } from "@/lib/supabase/server";

type Resultado = { ok: true } | { ok: false; erro: string };

const ERRO_GENERICO = "Não foi possível salvar agora. Confira sua conexão e tente de novo.";

/** A pessoa logada, a academia em uso e a jornada dela (método e semana). */
async function contexto() {
  const usuario = await getUsuarioAtual();
  if (!usuario.academia) throw new Error("Sem academia");
  const jornada = await getJornada(usuario.id, usuario.academia.id);
  if (!jornada) throw new Error("Sem jornada");
  const supabase = await createClient();
  return { supabase, usuario, jornada, alunoId: usuario.id, academiaId: usuario.academia.id };
}

/** Monta as respostas com o texto atual das perguntas (o servidor não confia no texto enviado). */
function montarRespostas(perguntas: Pergunta[], enviadas: Record<string, unknown>): Resposta[] {
  return perguntas.map((p) => ({
    chave: p.chave,
    pergunta: p.texto,
    resposta: typeof enviadas?.[p.chave] === "string" ? (enviadas[p.chave] as string).trim().slice(0, LIMITE_RESPOSTA) : "",
  }));
}

/** A6 · salva o Diário de hoje (cria ou atualiza). */
export async function salvarDiario(entrada: {
  respostas: Record<string, string>;
  anotacoes: string;
}): Promise<Resultado> {
  const { supabase, jornada, alunoId, academiaId } = await contexto();
  if (!jornada.metodo) return { ok: false, erro: "Sua turma não usa um método com Diário." };
  const instrumento = await getDiarioInstrumento(jornada.metodo.id);
  if (!instrumento) return { ok: false, erro: "O Diário ainda não foi configurado." };

  const respostas = montarRespostas(instrumento.conteudo.perguntas, entrada.respostas);
  const anotacoes = entrada.anotacoes?.trim().slice(0, 4000) || null;
  if (!respostas.some((r) => r.resposta) && !anotacoes) {
    return { ok: false, erro: "Responda pelo menos uma pergunta." };
  }

  const { data: existente } = await supabase
    .from("diario")
    .select("id")
    .eq("aluno_id", alunoId)
    .eq("academia_id", academiaId)
    .eq("dia", jornada.hoje)
    .maybeSingle();

  const { error } = existente
    ? await supabase.from("diario").update({ respostas, anotacoes }).eq("id", existente.id)
    : await supabase.from("diario").insert({ aluno_id: alunoId, academia_id: academiaId, respostas, anotacoes });
  if (error) return { ok: false, erro: ERRO_GENERICO };
  refresh();
  return { ok: true };
}

function escala(n: unknown) {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5;
}

/** A7 · check-in rápido: corpo, mente e emoções de 1 a 5 e o ajuste (opcional). */
export async function registrarCheckinRapido(entrada: {
  corpo: number;
  mente: number;
  emocoes: number;
  ajuste: string;
}): Promise<Resultado> {
  if (!escala(entrada.corpo) || !escala(entrada.mente) || !escala(entrada.emocoes)) {
    return { ok: false, erro: "Escolha uma opção para corpo, mente e emoções." };
  }
  const { supabase, alunoId, academiaId } = await contexto();
  const { error } = await supabase.from("checkin_rapido").insert({
    aluno_id: alunoId,
    academia_id: academiaId,
    corpo: entrada.corpo,
    mente: entrada.mente,
    emocoes: entrada.emocoes,
    ajuste: entrada.ajuste?.trim().slice(0, 500) || null,
  });
  if (error) return { ok: false, erro: ERRO_GENERICO };
  refresh();
  return { ok: true };
}

/** A10 · envia (ou corrige, enquanto não houver resposta) o check-in semanal. */
export async function enviarCheckinSemanal(entrada: {
  respostas: Record<string, string>;
  nota: number;
}): Promise<Resultado> {
  if (typeof entrada.nota !== "number" || !Number.isInteger(entrada.nota) || entrada.nota < 0 || entrada.nota > 10) {
    return { ok: false, erro: "Dê uma nota de 0 a 10 para a sua semana." };
  }
  const { supabase, jornada, alunoId, academiaId } = await contexto();
  if (!jornada.metodo) return { ok: false, erro: "Sua turma não usa um método com check-in semanal." };
  const instrumento = await getCheckinSemanalInstrumento(jornada.metodo.id);
  if (!instrumento) return { ok: false, erro: "O check-in semanal ainda não foi configurado." };
  const respostas = montarRespostas(instrumento.conteudo.perguntas, entrada.respostas);

  let consulta = supabase
    .from("checkin_semanal")
    .select("id, respondido_em")
    .eq("aluno_id", alunoId)
    .eq("academia_id", academiaId)
    .eq("semana", jornada.semana);
  consulta = jornada.matriculaId ? consulta.eq("matricula_id", jornada.matriculaId) : consulta.is("matricula_id", null);
  const { data: existente } = await consulta.maybeSingle();

  if (existente?.respondido_em) {
    return { ok: false, erro: "Seu professor já respondeu o check-in desta semana." };
  }
  const { error } = existente
    ? await supabase.from("checkin_semanal").update({ respostas, nota: entrada.nota }).eq("id", existente.id)
    : await supabase
        .from("checkin_semanal")
        .insert({ aluno_id: alunoId, academia_id: academiaId, semana: jornada.semana, respostas, nota: entrada.nota });
  if (error) return { ok: false, erro: ERRO_GENERICO };
  refresh();
  return { ok: true };
}

/** A8 · marca a prática como feita hoje, com uma reflexão curta (opcional). */
export async function marcarPraticaFeita(entrada: { praticaId: string; reflexao: string }): Promise<Resultado> {
  if (!/^[0-9a-f-]{36}$/i.test(entrada.praticaId ?? "")) return { ok: false, erro: "Prática inválida." };
  const { supabase, jornada, alunoId, academiaId } = await contexto();
  const reflexao = entrada.reflexao?.trim().slice(0, 2000) || null;

  const { data: existente } = await supabase
    .from("pratica_feita")
    .select("id")
    .eq("aluno_id", alunoId)
    .eq("academia_id", academiaId)
    .eq("pratica_id", entrada.praticaId)
    .eq("dia", jornada.hoje)
    .maybeSingle();

  const { error } = existente
    ? await supabase.from("pratica_feita").update({ reflexao }).eq("id", existente.id)
    : await supabase
        .from("pratica_feita")
        .insert({ aluno_id: alunoId, academia_id: academiaId, pratica_id: entrada.praticaId, reflexao });
  if (error) return { ok: false, erro: ERRO_GENERICO };
  refresh();
  return { ok: true };
}

/** Professor (ou admin) responde o check-in semanal de um aluno. */
export async function responderCheckin(entrada: { checkinId: number; texto: string }): Promise<Resultado> {
  const texto = entrada.texto?.trim() ?? "";
  if (!texto) return { ok: false, erro: "Escreva a sua resposta." };
  if (texto.length > 4000) return { ok: false, erro: "A resposta passou de 4000 letras." };
  const { supabase } = await exigirPapel(["professor", "admin"]);
  const { error } = await supabase.rpc("responder_checkin_semanal", { checkin: entrada.checkinId, texto });
  if (error) return { ok: false, erro: error.code === "42501" ? error.message : ERRO_GENERICO };
  refresh();
  return { ok: true };
}
