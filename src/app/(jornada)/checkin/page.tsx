import type { Metadata } from "next";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { getCheckinRapidoInstrumento, getJornada } from "@/lib/rotina";
import { SemMetodo } from "../sem-metodo";
import { FormularioCheckinRapido } from "./formulario-checkin";

export const metadata: Metadata = { title: "Check-in rápido" };

/** A7 · Check-in rápido: corpo, mente e emoções em segundos, e o ajuste do momento. */
export default function CheckinRapido() {
  return (
    <Suspense fallback={<p className="mt-10 text-center text-neutral-600">Carregando…</p>}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  const usuario = await getUsuarioAtual();
  const jornada = usuario.academia ? await getJornada(usuario.id, usuario.academia.id) : null;
  if (!jornada?.metodo) return <SemMetodo titulo="Check-in rápido" />;
  const instrumento = await getCheckinRapidoInstrumento(jornada.metodo.id);
  if (!instrumento) return <SemMetodo titulo="Check-in rápido" />;
  return (
    <FormularioCheckinRapido
      titulo={instrumento.nome}
      introducao={instrumento.introducao}
      escalas={instrumento.conteudo.escalas}
      rotulos={instrumento.conteudo.rotulos}
      perguntaAberta={instrumento.conteudo.pergunta_aberta}
    />
  );
}
