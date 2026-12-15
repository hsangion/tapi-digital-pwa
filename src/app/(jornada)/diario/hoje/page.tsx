import type { Metadata } from "next";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { formatarDia } from "@/lib/metodo-conteudo";
import { getDiarioInstrumento, getJornada, listarDiarios } from "@/lib/rotina";
import { SemMetodo } from "../../sem-metodo";
import { FormularioDiario } from "./formulario-diario";

export const metadata: Metadata = { title: "Diário de hoje" };

/** A6 · Diário de hoje: as perguntas do método em sequência e um campo livre. */
export default function DiarioDeHoje() {
  return (
    <Suspense fallback={<p className="mt-10 text-center text-neutral-600">Carregando…</p>}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  const usuario = await getUsuarioAtual();
  const jornada = usuario.academia ? await getJornada(usuario.id, usuario.academia.id) : null;
  if (!jornada?.metodo) return <SemMetodo titulo="Diário" />;
  const [instrumento, diarios] = await Promise.all([
    getDiarioInstrumento(jornada.metodo.id),
    listarDiarios(usuario.id, jornada.academiaId, 1),
  ]);
  if (!instrumento) return <SemMetodo titulo="Diário" />;
  const deHoje = diarios[0]?.dia === jornada.hoje ? diarios[0] : null;

  return (
    <FormularioDiario
      dia={formatarDia(jornada.hoje, true)}
      introducao={instrumento.introducao}
      perguntas={instrumento.conteudo.perguntas}
      campoLivre={instrumento.conteudo.campo_livre}
      respostasSalvas={Object.fromEntries((deHoje?.respostas ?? []).map((r) => [r.chave, r.resposta]))}
      anotacoesSalvas={deHoje?.anotacoes ?? ""}
      jaSalvo={Boolean(deHoje)}
    />
  );
}
