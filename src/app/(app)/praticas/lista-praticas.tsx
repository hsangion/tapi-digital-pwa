"use client";

import Link from "next/link";
import { useState } from "react";
import { PILARES_PRATICA, type ChavePilarPratica, type Pratica } from "@/lib/metodo-conteudo";

const FORMATOS = { texto: "Texto", audio: "Áudio", video: "Vídeo" };

export function ListaPraticas({
  praticas,
  semana,
  vezes,
  feitasHoje,
}: {
  praticas: Pratica[];
  semana: number;
  vezes: Record<string, number>;
  feitasHoje: string[];
}) {
  const [pilar, setPilar] = useState<ChavePilarPratica | null>(null);
  const filtradas = praticas.filter((p) => !pilar || p.pilar === pilar);
  const liberadas = filtradas.filter((p) => p.semanaLiberacao <= semana);
  const proximas = filtradas.filter((p) => p.semanaLiberacao > semana);

  return (
    <>
      <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrar por pilar">
        {([null, ...Object.keys(PILARES_PRATICA)] as (ChavePilarPratica | null)[]).map((chave) => {
          const ativo = pilar === chave;
          return (
            <button
              key={chave ?? "todos"}
              type="button"
              aria-pressed={ativo}
              onClick={() => setPilar(chave)}
              className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold ${
                ativo ? "border-dourado bg-dourado text-white" : "border-neutral-600 text-neutral-200"
              }`}
            >
              {chave ? PILARES_PRATICA[chave].nome : "Todos"}
            </button>
          );
        })}
      </div>

      {liberadas.length === 0 ? (
        <div className="cartao mt-4">
          <p className="text-neutral-300">Nenhuma prática liberada deste pilar ainda.</p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {liberadas.map((p) => {
            const info = PILARES_PRATICA[p.pilar];
            const n = vezes[p.id] ?? 0;
            const hoje = feitasHoje.includes(p.id);
            return (
              <li key={p.id}>
                <Link href={`/praticas/${p.id}`} className="cartao flex items-center gap-4">
                  <span className={`w-1.5 self-stretch rounded ${info.classe}`} aria-hidden />
                  <span className="flex flex-1 flex-col gap-1">
                    <span className="text-xs font-semibold tracking-wide uppercase" style={{ color: info.cor }}>
                      {info.nome}
                    </span>
                    <span className="font-titulo text-xl font-bold">{p.titulo}</span>
                    {p.resumo && <span className="text-sm text-neutral-300">{p.resumo}</span>}
                    <span className="text-xs text-neutral-400">
                      {FORMATOS[p.formato]}
                      {p.duracaoMin ? ` · ${p.duracaoMin} min` : ""}
                      {n > 0 ? ` · feita ${n}x` : ""}
                    </span>
                  </span>
                  {hoje && (
                    <span className="shrink-0 rounded-full bg-dourado px-3 py-1 text-xs font-bold text-white">Feita hoje</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {proximas.length > 0 && (
        <>
          <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">Nas próximas semanas</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {proximas.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 rounded-lg border border-grafite px-4 py-3 text-neutral-400">
                <span>
                  <span className="sr-only">{PILARES_PRATICA[p.pilar].nome}: </span>
                  {p.titulo}
                </span>
                <span className="shrink-0 text-xs">semana {p.semanaLiberacao}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
