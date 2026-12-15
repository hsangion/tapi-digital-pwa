import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { getEstadoJornada } from "@/lib/jornada";
import { FluxoDiagnostico, type EtapaDiagnostico } from "./fluxo-diagnostico";

export const metadata: Metadata = { title: "Diagnóstico" };

/** A3 · Diagnóstico: Avaliação de Vitalidade, Roda da Performance e (em breve) arquétipo. */
export default function Diagnostico() {
  return (
    <Suspense fallback={<p className="mt-10 text-center text-neutral-600">Carregando…</p>}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  const usuario = await getUsuarioAtual();
  const estado = await getEstadoJornada(usuario.id, usuario.academia?.id ?? null);
  if (!estado.boasVindasFeitas) redirect("/boas-vindas");

  const v = estado.vitalidade;
  const roda = estado.rodas.find((r) => r.mesJornada === 0) ?? null;

  let inicio: EtapaDiagnostico = "intro";
  if (v?.concluidaEm) {
    inicio = roda ? "concluido" : "roda";
  } else if (v) {
    // Rascunho: continua na primeira dimensão com nota em branco.
    const primeiraVazia = v.notas.findIndex((n) => n === null);
    inicio = primeiraVazia === -1 ? "resultado" : (`dimensao-${Math.floor(primeiraVazia / 5)}` as EtapaDiagnostico);
  }

  return (
    <FluxoDiagnostico
      inicio={inicio}
      notasSalvas={v?.notas ?? Array(20).fill(null)}
      rodaSalva={roda ? { corpo: roda.corpo, mente: roda.mente, emocoes: roda.emocoes, proposito: roda.proposito } : null}
      riscoSaude={Boolean(estado.saude?.risco && !estado.saude.liberado)}
    />
  );
}
