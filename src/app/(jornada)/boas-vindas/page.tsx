import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { getEstadoJornada } from "@/lib/jornada";
import { FluxoBoasVindas } from "./fluxo-boas-vindas";

export const metadata: Metadata = { title: "Boas-vindas" };

/** A2 · Boas-vindas e instalação: método, jornada, professor, instalação, termos e questionário de saúde. */
export default function BoasVindas() {
  return (
    <Suspense fallback={<p className="mt-10 text-center text-neutral-600">Carregando…</p>}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  const usuario = await getUsuarioAtual();
  const estado = await getEstadoJornada(usuario.id, usuario.academia?.id ?? null);
  if (estado.boasVindasFeitas) redirect("/diagnostico");

  return (
    <FluxoBoasVindas
      nome={usuario.nome?.split(" ")[0] ?? null}
      inicio={estado.aceitouTermos ? "saude" : "metodo"}
    />
  );
}
