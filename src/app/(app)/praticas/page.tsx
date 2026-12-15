import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { getJornada, listarPraticas, listarPraticasFeitas } from "@/lib/rotina";
import { ListaPraticas } from "./lista-praticas";

export const metadata = { title: "Práticas" };

/** A8 · Práticas dos pilares: biblioteca filtrada por pilar, liberada conforme a semana da jornada. */
export default function Praticas() {
  return (
    <main>
      <h1 className="titulo-tela text-3xl">Práticas</h1>
      <p className="mt-2 text-neutral-300">Práticas curtas para cuidar dos quatro pilares, não só do corpo.</p>
      <Suspense fallback={<div className="cartao mt-6 h-32" />}>
        <Conteudo />
      </Suspense>
    </main>
  );
}

async function Conteudo() {
  const usuario = await getUsuarioAtual();
  const jornada = usuario.academia ? await getJornada(usuario.id, usuario.academia.id) : null;
  if (!jornada?.metodo) {
    return (
      <div className="cartao mt-6">
        <p className="text-neutral-300">As práticas fazem parte de um método. Sua turma ainda não tem método definido.</p>
      </div>
    );
  }
  const [praticas, feitas] = await Promise.all([
    listarPraticas(jornada.metodo.id),
    listarPraticasFeitas(usuario.id, jornada.academiaId),
  ]);
  const vezes: Record<string, number> = {};
  for (const f of feitas) vezes[f.praticaId] = (vezes[f.praticaId] ?? 0) + 1;
  const hoje = feitas.filter((f) => f.dia === jornada.hoje).map((f) => f.praticaId);

  return <ListaPraticas praticas={praticas} semana={jornada.semana} vezes={vezes} feitasHoje={hoje} />;
}
