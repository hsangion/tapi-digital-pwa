"use server";

import { getUsuarioAtual } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PERGUNTAS_SAUDE, VERSAO_TERMOS, type NotasRoda } from "@/lib/diagnostico";

type Resultado = { ok: true } | { ok: false; erro: string };

const ERRO_GENERICO = "Não foi possível salvar agora. Confira sua conexão e tente de novo.";

/** O aluno logado e a academia em uso: cada registro da jornada pertence a uma academia. */
async function clienteLogado() {
  const usuario = await getUsuarioAtual();
  if (!usuario.academia) throw new Error("Sem academia");
  const supabase = await createClient();
  return { supabase, alunoId: usuario.id, academiaId: usuario.academia.id };
}

/** A2 · aceite dos termos e do consentimento para dados de saúde e emocionais. */
export async function aceitarTermos(entrada: {
  aceitaTermos: boolean;
  consenteDadosSaude: boolean;
}): Promise<Resultado> {
  if (entrada.aceitaTermos !== true || entrada.consenteDadosSaude !== true) {
    return { ok: false, erro: "Para continuar, marque as duas confirmações." };
  }
  const { supabase, alunoId, academiaId } = await clienteLogado();
  const { error } = await supabase
    .from("aceite_termos")
    .upsert(
      {
        aluno_id: alunoId,
        academia_id: academiaId,
        versao: VERSAO_TERMOS,
        aceita_termos: true,
        consente_dados_saude: true,
      },
      { onConflict: "aluno_id,academia_id,versao", ignoreDuplicates: true },
    );
  return error ? { ok: false, erro: ERRO_GENERICO } : { ok: true };
}

/** A2 · questionário de saúde (PAR-Q). Devolve se houve resposta de risco. */
export async function salvarQuestionarioSaude(entrada: {
  respostas: boolean[];
  observacao: string;
}): Promise<{ ok: true; risco: boolean } | { ok: false; erro: string }> {
  const { respostas } = entrada;
  if (
    !Array.isArray(respostas) ||
    respostas.length !== PERGUNTAS_SAUDE.length ||
    respostas.some((r) => typeof r !== "boolean")
  ) {
    return { ok: false, erro: "Responda todas as perguntas." };
  }
  const observacao = entrada.observacao?.trim().slice(0, 1000) || null;
  const { supabase, alunoId, academiaId } = await clienteLogado();
  const { error } = await supabase
    .from("questionario_saude")
    .insert({ aluno_id: alunoId, academia_id: academiaId, respostas, observacao });
  if (error) return { ok: false, erro: ERRO_GENERICO };
  return { ok: true, risco: respostas.includes(true) };
}

function notaValida(n: unknown, min: number, max: number) {
  return typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
}

/**
 * A3 · salva as 5 notas de uma dimensão da Avaliação de Vitalidade no rascunho
 * (cria o rascunho se ainda não existe). Permite pausar e continuar depois.
 */
export async function salvarDimensao(entrada: {
  dimensao: number; // 0 a 3
  notas: number[]; // 5 notas de 0 a 10
}): Promise<Resultado> {
  const { dimensao, notas } = entrada;
  if (!notaValida(dimensao, 0, 3) || notas?.length !== 5 || !notas.every((n) => notaValida(n, 0, 10))) {
    return { ok: false, erro: "Dê uma nota de 0 a 10 para cada afirmação." };
  }
  const { supabase, alunoId, academiaId } = await clienteLogado();

  const { data: rascunho, error: erroLeitura } = await supabase
    .from("avaliacao_vitalidade")
    .select("id, notas")
    .eq("aluno_id", alunoId)
    .eq("academia_id", academiaId)
    .is("concluida_em", null)
    .maybeSingle();
  if (erroLeitura) return { ok: false, erro: ERRO_GENERICO };

  const todas: (number | null)[] = rascunho?.notas ?? Array(20).fill(null);
  todas.splice(dimensao * 5, 5, ...notas);

  const { error } = rascunho
    ? await supabase.from("avaliacao_vitalidade").update({ notas: todas }).eq("id", rascunho.id)
    : await supabase.from("avaliacao_vitalidade").insert({ aluno_id: alunoId, academia_id: academiaId, notas: todas });
  return error ? { ok: false, erro: ERRO_GENERICO } : { ok: true };
}

/** A3 · conclui a Avaliação de Vitalidade, com as respostas da reflexão final (opcionais). */
export async function concluirVitalidade(entrada: {
  reflexaoDrena: string;
  reflexao3Dias: string;
}): Promise<Resultado> {
  const { supabase, alunoId, academiaId } = await clienteLogado();
  const { data, error } = await supabase
    .from("avaliacao_vitalidade")
    .update({
      reflexao_drena: entrada.reflexaoDrena?.trim().slice(0, 2000) || null,
      reflexao_3_dias: entrada.reflexao3Dias?.trim().slice(0, 2000) || null,
      concluida_em: new Date().toISOString(),
    })
    .eq("aluno_id", alunoId)
    .eq("academia_id", academiaId)
    .is("concluida_em", null)
    .select("id");
  if (error || !data?.length) return { ok: false, erro: ERRO_GENERICO };
  return { ok: true };
}

/** A3 · Roda da Performance do início da jornada (mês 0). */
export async function salvarRoda(notas: NotasRoda): Promise<Resultado> {
  const chaves = ["corpo", "mente", "emocoes", "proposito"] as const;
  if (!chaves.every((c) => notaValida(notas?.[c], 1, 5))) {
    return { ok: false, erro: "Dê uma nota de 1 a 5 para cada pilar." };
  }
  const { supabase, alunoId, academiaId } = await clienteLogado();
  const { error } = await supabase.from("roda_performance").upsert(
    {
      aluno_id: alunoId,
      academia_id: academiaId,
      mes_jornada: 0,
      corpo: notas.corpo,
      mente: notas.mente,
      emocoes: notas.emocoes,
      proposito: notas.proposito,
      respondida_em: new Date().toISOString(),
    },
    { onConflict: "aluno_id,academia_id,mes_jornada" },
  );
  return error ? { ok: false, erro: ERRO_GENERICO } : { ok: true };
}
