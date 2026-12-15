import Link from "next/link";
import { Suspense } from "react";
import { ResultadoVitalidade } from "@/components/resultado-vitalidade";
import { RodaRadar } from "@/components/roda-radar";
import { getUsuarioAtual } from "@/lib/auth";
import { getEstadoJornada } from "@/lib/jornada";

export const metadata = { title: "Evolução" };

/** A9 · Evolução (primeira versão): resultados do diagnóstico. Mapa de Evolução no incremento 7. */
export default function Evolucao() {
  return (
    <main>
      <h1 className="titulo-tela text-3xl">Evolução</h1>
      <Suspense fallback={<p className="mt-6 text-neutral-300">Carregando…</p>}>
        <Resultados />
      </Suspense>
    </main>
  );
}

async function Resultados() {
  const usuario = await getUsuarioAtual();
  const estado = await getEstadoJornada(usuario.id, usuario.academia?.id ?? null);
  const v = estado.vitalidade?.concluidaEm ? estado.vitalidade : null;

  if (!v && estado.rodas.length === 0) {
    return (
      <div className="cartao mt-6">
        <p className="text-neutral-300">Seus resultados aparecem aqui depois do diagnóstico.</p>
        <Link href="/diagnostico" className="botao-primario mt-4 w-full">
          Fazer o diagnóstico
        </Link>
      </div>
    );
  }

  const rotuloMes = (m: number) => (m === 0 ? "Início" : `Mês ${m}`);

  return (
    <>
      {estado.rodas.length > 0 && (
        <section className="mt-6">
          <h2 className="font-titulo text-xl font-bold uppercase">Roda da Performance</h2>
          <div className="cartao mt-3">
            <RodaRadar
              titulo="Roda da Performance Integral"
              series={estado.rodas.map((r) => ({
                rotulo: rotuloMes(r.mesJornada),
                notas: { corpo: r.corpo, mente: r.mente, emocoes: r.emocoes, proposito: r.proposito },
              }))}
            />
          </div>
        </section>
      )}

      {v && (
        <section className="mt-8">
          <h2 className="font-titulo text-xl font-bold uppercase">Avaliação de Vitalidade</h2>
          <p className="text-sm text-neutral-300">
            Feita em {new Date(v.concluidaEm!).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
          </p>
          <ResultadoVitalidade notas={v.notas as number[]} />
        </section>
      )}
    </>
  );
}
