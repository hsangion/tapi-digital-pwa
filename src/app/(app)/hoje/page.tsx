import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";

export const metadata = { title: "Hoje" };

const PILARES = [
  { nome: "Corpo", cor: "bg-corpo", texto: "Vitalidade" },
  { nome: "Mente", cor: "bg-mente", texto: "Clareza" },
  { nome: "Emoções", cor: "bg-emocoes", texto: "Equilíbrio emocional" },
  { nome: "Propósito", cor: "bg-proposito", texto: "Sentido" },
];

/** A4 · Hoje (versão da fundação). */
export default function Hoje() {
  return (
    <main>
      <Suspense fallback={<h1 className="titulo-tela text-3xl">Hoje</h1>}>
        <Saudacao />
      </Suspense>
      <p className="mt-2 text-neutral-300">
        Sua jornada de 90 dias pelo Protocolo 4D começa aqui.
      </p>

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">
        Os quatro pilares
      </h2>
      <ul className="mt-3 grid grid-cols-2 gap-3">
        {PILARES.map((p) => (
          <li key={p.nome} className="cartao flex flex-col gap-2">
            <span className={`h-1.5 w-10 rounded ${p.cor}`} aria-hidden />
            <span className="font-titulo text-xl font-bold">{p.nome}</span>
            <span className="text-sm text-neutral-300">{p.texto}</span>
          </li>
        ))}
      </ul>

      <div className="cartao mt-6">
        <p className="text-neutral-300">
          Em breve você verá aqui o treino do dia, o Diário e os check-ins.
        </p>
      </div>
    </main>
  );
}

async function Saudacao() {
  const usuario = await getUsuarioAtual();
  const nome = usuario.nome?.split(" ")[0];
  return <h1 className="titulo-tela text-3xl">{nome ? `Olá, ${nome}` : "Hoje"}</h1>;
}
