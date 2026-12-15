"use client";

import { useState, useTransition } from "react";
import { responderCheckin } from "@/lib/acoes-rotina";
import type { Resposta } from "@/lib/metodo-conteudo";

type Checkin = {
  id: number;
  alunoNome: string;
  semana: number;
  nota: number;
  respostas: Resposta[];
  enviadoEm: string;
};

/** Check-in semanal de um aluno, com o campo de resposta do professor. */
export function ResponderCheckin({ checkin }: { checkin: Checkin }) {
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  function enviar() {
    setErro(null);
    iniciar(async () => {
      const r = await responderCheckin({ checkinId: checkin.id, texto });
      if (!r.ok) setErro(r.erro);
    });
  }

  return (
    <li className="cartao">
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{checkin.alunoNome}</span>
        <span className="text-sm text-neutral-400">
          Semana {checkin.semana} ·{" "}
          {new Date(checkin.enviadoEm).toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "America/Sao_Paulo" })}
        </span>
      </p>
      <dl className="mt-3 flex flex-col gap-2 text-sm">
        {checkin.respostas
          .filter((r) => r.resposta)
          .map((r) => (
            <div key={r.chave}>
              <dt className="text-neutral-400">{r.pergunta}</dt>
              <dd className="whitespace-pre-line">{r.resposta}</dd>
            </div>
          ))}
        <div>
          <dt className="text-neutral-400">Nota da semana</dt>
          <dd className="font-titulo text-xl font-bold">{checkin.nota}</dd>
        </div>
      </dl>
      <label className="mt-4 flex flex-col gap-2">
        <span className="text-sm font-semibold">Sua resposta</span>
        <textarea
          rows={3}
          maxLength={4000}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className="w-full rounded-lg border border-cinza bg-[#141414] p-3 text-base text-white focus:outline-2 focus:outline-dourado"
        />
      </label>
      {erro && (
        <p role="alert" className="mt-2 text-sm text-[#f4c0af]">
          {erro}
        </p>
      )}
      <button type="button" onClick={enviar} disabled={!texto.trim() || enviando} className="botao-primario mt-3 w-full">
        {enviando ? "Enviando…" : "Responder"}
      </button>
    </li>
  );
}
