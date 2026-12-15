import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { getJornada, listarPraticas, listarPraticasFeitas } from "@/lib/rotina";
import { SemMetodo } from "../../sem-metodo";
import { DetalhePratica } from "./detalhe-pratica";

export const metadata: Metadata = { title: "Prática" };

/** A8 · Prática: o passo a passo, marcar como feita e deixar uma reflexão curta. */
export default function PaginaPratica({ params }: PageProps<"/praticas/[id]">) {
  return (
    <Suspense fallback={<p className="mt-10 text-center text-neutral-600">Carregando…</p>}>
      <Conteudo params={params} />
    </Suspense>
  );
}

async function Conteudo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const usuario = await getUsuarioAtual();
  const jornada = usuario.academia ? await getJornada(usuario.id, usuario.academia.id) : null;
  if (!jornada?.metodo) return <SemMetodo titulo="Prática" />;
  const [praticas, feitas] = await Promise.all([
    listarPraticas(jornada.metodo.id),
    listarPraticasFeitas(usuario.id, jornada.academiaId),
  ]);
  const pratica = praticas.find((p) => p.id === id);
  if (!pratica) notFound();
  const minhas = feitas.filter((f) => f.praticaId === id);
  const deHoje = minhas.find((f) => f.dia === jornada.hoje) ?? null;

  return (
    <DetalhePratica
      pratica={pratica}
      liberada={pratica.semanaLiberacao <= jornada.semana}
      feitaHoje={Boolean(deHoje)}
      reflexaoHoje={deHoje?.reflexao ?? ""}
      vezes={minhas.length}
    />
  );
}
