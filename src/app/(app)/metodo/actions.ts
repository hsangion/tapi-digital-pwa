"use server";

import { refresh } from "next/cache";
import { getUsuarioAtual } from "@/lib/auth";
import { chaveDoTexto, pilarValido, type ChavePilarPratica, type TipoInstrumento } from "@/lib/metodo-conteudo";
import { createClient } from "@/lib/supabase/server";

type Resultado = { ok: true; mensagem?: string } | { ok: false; erro: string };

const ERRO_GENERICO = "Não foi possível salvar agora. Confira sua conexão e tente de novo.";
const UUID = /^[0-9a-f-]{36}$/i;

/** As regras do banco (pode_editar_metodo) decidem; aqui só conferimos que há sessão. */
async function cliente() {
  const usuario = await getUsuarioAtual();
  const supabase = await createClient();
  return { supabase, usuario };
}

function texto(valor: unknown, max: number) {
  return typeof valor === "string" ? valor.trim().slice(0, max) : "";
}

/** Nenhuma linha alterada = sem permissão (a regra de acesso esconde a linha). */
function semLinhas(data: unknown[] | null) {
  return !data || data.length === 0;
}

// ── Etapas ──────────────────────────────────────────────────────

export async function salvarEtapas(entrada: {
  metodoId: string;
  etapas: { id: string; nome: string; descricao: string; semanaInicio: number; semanaFim: number }[];
  aprovado: boolean;
}): Promise<Resultado> {
  if (!UUID.test(entrada.metodoId)) return { ok: false, erro: "Método inválido." };
  const etapas = entrada.etapas ?? [];
  for (const e of etapas) {
    if (texto(e.nome, 40).length < 2) return { ok: false, erro: "Cada etapa precisa de um nome." };
    if (!Number.isInteger(e.semanaInicio) || !Number.isInteger(e.semanaFim) || e.semanaInicio < 1 || e.semanaFim < e.semanaInicio) {
      return { ok: false, erro: `Confira as semanas da etapa ${e.nome}.` };
    }
  }
  const { supabase } = await cliente();
  for (const e of etapas) {
    const { data, error } = await supabase
      .from("metodo_etapa")
      .update({
        nome: texto(e.nome, 40),
        descricao: texto(e.descricao, 1000) || null,
        semana_inicio: e.semanaInicio,
        semana_fim: e.semanaFim,
        provisorio: !entrada.aprovado,
      })
      .eq("id", e.id)
      .eq("metodo_id", entrada.metodoId)
      .select("id");
    if (error) return { ok: false, erro: ERRO_GENERICO };
    if (semLinhas(data)) return { ok: false, erro: "Você não pode editar este método." };
  }
  refresh();
  return { ok: true, mensagem: "Etapas salvas." };
}

// ── Instrumentos ────────────────────────────────────────────────

type PerguntaEditada = { chave?: string; texto: string; pilar?: string };

function perguntasLimpas(lista: PerguntaEditada[], comPilar: boolean) {
  const usadas = new Set<string>();
  const saida: { chave: string; texto: string; pilar?: ChavePilarPratica }[] = [];
  for (const p of lista ?? []) {
    const t = texto(p.texto, 300);
    if (!t) continue;
    const chave =
      p.chave && /^[a-z0-9_]{1,40}$/.test(p.chave) && !usadas.has(p.chave) ? (usadas.add(p.chave), p.chave) : chaveDoTexto(t, usadas);
    saida.push(comPilar && pilarValido(p.pilar) ? { chave, texto: t, pilar: p.pilar } : { chave, texto: t });
  }
  return saida;
}

export async function salvarInstrumento(entrada: {
  metodoId: string;
  tipo: TipoInstrumento;
  nome: string;
  introducao: string;
  perguntas?: PerguntaEditada[];
  campoLivre?: string;
  escalas?: { chave: "corpo" | "mente" | "emocoes"; texto: string }[];
  rotulos?: string[];
  perguntaAberta?: string;
  textoNota?: string;
  aprovado: boolean;
}): Promise<Resultado> {
  if (!UUID.test(entrada.metodoId)) return { ok: false, erro: "Método inválido." };
  const nome = texto(entrada.nome, 60);
  if (nome.length < 2) return { ok: false, erro: "Dê um nome ao instrumento." };

  let conteudo: Record<string, unknown>;
  if (entrada.tipo === "diario") {
    const perguntas = perguntasLimpas(entrada.perguntas ?? [], true);
    if (perguntas.length === 0 || perguntas.length > 15) return { ok: false, erro: "O Diário precisa ter de 1 a 15 perguntas." };
    conteudo = { perguntas, campo_livre: texto(entrada.campoLivre, 100) || "Anotações" };
  } else if (entrada.tipo === "checkin_semanal") {
    const perguntas = perguntasLimpas(entrada.perguntas ?? [], false);
    if (perguntas.length === 0 || perguntas.length > 10) return { ok: false, erro: "O check-in semanal precisa ter de 1 a 10 perguntas." };
    conteudo = { perguntas, nota: texto(entrada.textoNota, 200) || "Que nota você dá para a sua semana?" };
  } else if (entrada.tipo === "checkin_rapido") {
    const chaves = ["corpo", "mente", "emocoes"] as const;
    const escalas = chaves.map((chave) => ({
      chave,
      texto: texto(entrada.escalas?.find((e) => e.chave === chave)?.texto, 200),
    }));
    const rotulos = (entrada.rotulos ?? []).map((r) => texto(r, 30));
    if (escalas.some((e) => !e.texto)) return { ok: false, erro: "Escreva as três perguntas (corpo, mente e emoções)." };
    if (rotulos.length !== 5 || rotulos.some((r) => !r)) return { ok: false, erro: "Escreva os 5 rótulos da escala." };
    conteudo = { escalas, rotulos, pergunta_aberta: texto(entrada.perguntaAberta, 200) || "Qual ajuste preciso agora?" };
  } else {
    return { ok: false, erro: "Instrumento inválido." };
  }

  const { supabase } = await cliente();
  const { data, error } = await supabase
    .from("metodo_instrumento")
    .update({ nome, introducao: texto(entrada.introducao, 1000) || null, conteudo, provisorio: !entrada.aprovado })
    .eq("metodo_id", entrada.metodoId)
    .eq("tipo", entrada.tipo)
    .select("id");
  if (error) return { ok: false, erro: ERRO_GENERICO };
  if (semLinhas(data)) return { ok: false, erro: "Você não pode editar este método." };
  refresh();
  return { ok: true, mensagem: "Salvo. Os alunos já veem o texto novo." };
}

// ── Práticas ────────────────────────────────────────────────────

export async function salvarPratica(entrada: {
  metodoId: string;
  id: string | null;
  pilar: string;
  titulo: string;
  resumo: string;
  conteudo: string;
  formato: string;
  midiaUrl: string;
  duracaoMin: number | null;
  semanaLiberacao: number;
  ordem: number;
  ativa: boolean;
  aprovado: boolean;
}): Promise<Resultado & { id?: string }> {
  if (!UUID.test(entrada.metodoId) || (entrada.id !== null && !UUID.test(entrada.id))) return { ok: false, erro: "Prática inválida." };
  if (!pilarValido(entrada.pilar)) return { ok: false, erro: "Escolha o pilar." };
  const titulo = texto(entrada.titulo, 80);
  const conteudo = texto(entrada.conteudo, 8000);
  if (titulo.length < 2) return { ok: false, erro: "Dê um título à prática." };
  if (!conteudo) return { ok: false, erro: "Escreva o passo a passo da prática." };
  const formato = ["texto", "audio", "video"].includes(entrada.formato) ? entrada.formato : "texto";
  const midiaUrl = texto(entrada.midiaUrl, 500);
  if (midiaUrl && !/^https:\/\/\S+$/.test(midiaUrl)) return { ok: false, erro: "O link do áudio ou vídeo precisa começar com https://" };
  if (formato !== "texto" && !midiaUrl) return { ok: false, erro: "Cole o link do áudio ou vídeo." };
  const duracao = entrada.duracaoMin && Number.isInteger(entrada.duracaoMin) ? Math.min(Math.max(entrada.duracaoMin, 1), 180) : null;
  const semana = Number.isInteger(entrada.semanaLiberacao) ? Math.min(Math.max(entrada.semanaLiberacao, 1), 104) : 1;

  const linha = {
    pilar: entrada.pilar,
    titulo,
    resumo: texto(entrada.resumo, 300) || null,
    conteudo,
    formato,
    midia_url: midiaUrl || null,
    duracao_min: duracao,
    semana_liberacao: semana,
    ordem: Number.isInteger(entrada.ordem) ? entrada.ordem : 0,
    ativa: entrada.ativa !== false,
    provisorio: !entrada.aprovado,
  };

  const { supabase } = await cliente();
  if (entrada.id) {
    const { data, error } = await supabase
      .from("pratica")
      .update(linha)
      .eq("id", entrada.id)
      .eq("metodo_id", entrada.metodoId)
      .select("id");
    if (error) return { ok: false, erro: ERRO_GENERICO };
    if (semLinhas(data)) return { ok: false, erro: "Você não pode editar este método." };
    refresh();
    return { ok: true, mensagem: linha.ativa ? "Prática salva." : "Prática arquivada.", id: entrada.id };
  }
  const { data, error } = await supabase
    .from("pratica")
    .insert({ ...linha, metodo_id: entrada.metodoId })
    .select("id")
    .single();
  if (error || !data) return { ok: false, erro: error?.code === "42501" ? "Você não pode editar este método." : ERRO_GENERICO };
  refresh();
  return { ok: true, mensagem: "Prática criada.", id: data.id };
}

// ── Editores ────────────────────────────────────────────────────

export async function convidarEditor(entrada: { metodoId: string; perfilId: string }): Promise<Resultado> {
  if (!UUID.test(entrada.metodoId) || !UUID.test(entrada.perfilId)) return { ok: false, erro: "Escolha uma pessoa." };
  const { supabase, usuario } = await cliente();
  const { error } = await supabase
    .from("metodo_editor")
    .insert({ metodo_id: entrada.metodoId, perfil_id: entrada.perfilId, criado_por: usuario.id });
  if (error) {
    if (error.code === "23505") return { ok: false, erro: "Esta pessoa já edita o método." };
    if (error.code === "42501") return { ok: false, erro: "Só quem administra o método convida editores." };
    return { ok: false, erro: ERRO_GENERICO };
  }
  refresh();
  return { ok: true, mensagem: "Pessoa convidada." };
}

export async function removerEditor(entrada: { metodoId: string; perfilId: string }): Promise<Resultado> {
  if (!UUID.test(entrada.metodoId) || !UUID.test(entrada.perfilId)) return { ok: false, erro: "Pessoa inválida." };
  const { supabase } = await cliente();
  const { data, error } = await supabase
    .from("metodo_editor")
    .delete()
    .eq("metodo_id", entrada.metodoId)
    .eq("perfil_id", entrada.perfilId)
    .select("perfil_id");
  if (error) return { ok: false, erro: ERRO_GENERICO };
  if (semLinhas(data)) return { ok: false, erro: "Só quem administra o método remove editores." };
  refresh();
  return { ok: true };
}
