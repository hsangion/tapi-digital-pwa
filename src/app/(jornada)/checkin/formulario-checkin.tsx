"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Aviso, Cabecalho, CampoTexto } from "@/components/rotina-ui";
import { registrarCheckinRapido } from "@/lib/acoes-rotina";
import { PILARES_PRATICA, type ConteudoCheckinRapido } from "@/lib/metodo-conteudo";

type Chave = ConteudoCheckinRapido["escalas"][number]["chave"];

export function FormularioCheckinRapido({
  titulo,
  introducao,
  escalas,
  rotulos,
  perguntaAberta,
}: {
  titulo: string;
  introducao: string | null;
  escalas: ConteudoCheckinRapido["escalas"];
  rotulos: string[];
  perguntaAberta: string;
}) {
  const [notas, setNotas] = useState<Partial<Record<Chave, number>>>({});
  const [ajuste, setAjuste] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState(false);
  const [enviando, iniciar] = useTransition();
  const completo = escalas.every((e) => notas[e.chave]);

  function enviar() {
    setErro(null);
    iniciar(async () => {
      const r = await registrarCheckinRapido({
        corpo: notas.corpo ?? 0,
        mente: notas.mente ?? 0,
        emocoes: notas.emocoes ?? 0,
        ajuste,
      });
      if (r.ok) setFeito(true);
      else setErro(r.erro);
    });
  }

  if (feito) {
    return (
      <main className="flex flex-1 flex-col">
        <Cabecalho titulo="Check-in feito" />
        <p className="text-lg">Perceber como você está já é parte do ajuste.</p>
        {ajuste.trim() && (
          <p className="mt-4 rounded-lg bg-white p-4">
            <span className="text-sm text-neutral-600">Seu ajuste agora: </span>
            {ajuste.trim()}
          </p>
        )}
        <Link href="/hoje" className="botao-primario mt-auto w-full">
          Voltar para Hoje
        </Link>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col">
      <Cabecalho titulo={titulo} />
      {introducao && <p className="text-neutral-700">{introducao}</p>}

      <div className="mt-6 flex flex-col gap-7">
        {escalas.map((e) => (
          <fieldset key={e.chave}>
            <legend className="flex items-center gap-2 font-semibold">
              <span className="h-4 w-1.5 rounded" style={{ background: PILARES_PRATICA[e.chave].cor }} aria-hidden />
              {e.texto}
            </legend>
            <div role="radiogroup" aria-label={e.texto} className="mt-3 grid grid-cols-5 gap-1.5">
              {rotulos.map((rotulo, i) => {
                const n = i + 1;
                const marcado = notas[e.chave] === n;
                return (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={marcado}
                    aria-label={`${e.texto} ${rotulo}`}
                    onClick={() => setNotas((atual) => ({ ...atual, [e.chave]: n }))}
                    className={`flex min-h-16 flex-col items-center justify-center rounded-lg border px-1 text-center transition-colors ${
                      marcado ? "border-dourado bg-dourado text-white" : "border-neutral-300 bg-white text-neutral-800"
                    }`}
                  >
                    <span className="text-lg font-bold">{n}</span>
                    <span className="text-[11px] leading-tight">{rotulo}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
        <CampoTexto id="ajuste" rotulo={`${perguntaAberta} (opcional)`} valor={ajuste} onChange={setAjuste} linhas={2} max={500} />
      </div>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <button type="button" onClick={enviar} className="botao-primario mt-8 w-full" disabled={!completo || enviando}>
        {enviando ? "Salvando…" : "Registrar check-in"}
      </button>
    </main>
  );
}
