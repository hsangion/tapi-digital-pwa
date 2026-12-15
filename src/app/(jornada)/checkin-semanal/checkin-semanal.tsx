"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { EscolhaNota } from "@/components/jornada-ui";
import { Aviso, Cabecalho, CampoTexto } from "@/components/rotina-ui";
import { enviarCheckinSemanal } from "@/lib/acoes-rotina";
import type { Pergunta, Resposta } from "@/lib/metodo-conteudo";

type Checkin = {
  id: number;
  semana: number;
  respostas: Resposta[];
  nota: number;
  enviadoEm: string;
  resposta: string | null;
  respondidoEm: string | null;
  respondidoPor: string | null;
};

function data(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
}

function Leitura({ c }: { c: Checkin }) {
  return (
    <>
      <dl className="flex flex-col gap-3">
        {c.respostas
          .filter((r) => r.resposta)
          .map((r) => (
            <div key={r.chave}>
              <dt className="text-sm text-neutral-600">{r.pergunta}</dt>
              <dd className="whitespace-pre-line">{r.resposta}</dd>
            </div>
          ))}
        <div>
          <dt className="text-sm text-neutral-600">Nota da semana</dt>
          <dd className="font-titulo text-2xl font-bold">{c.nota}</dd>
        </div>
      </dl>
      {c.resposta ? (
        <div className="mt-4 rounded-lg border-l-4 border-dourado bg-[#f3ece0] p-4">
          <p className="text-sm font-semibold text-dourado-escuro">
            {c.respondidoPor ?? "Seu professor"} respondeu{c.respondidoEm ? ` em ${data(c.respondidoEm)}` : ""}
          </p>
          <p className="mt-1 whitespace-pre-line">{c.resposta}</p>
        </div>
      ) : (
        <p className="mt-4 text-sm text-neutral-600">Aguardando a resposta do seu professor.</p>
      )}
    </>
  );
}

export function CheckinSemanal({
  semana,
  titulo,
  introducao,
  perguntas,
  textoNota,
  desta,
  anteriores,
}: {
  semana: number;
  titulo: string;
  introducao: string | null;
  perguntas: Pergunta[];
  textoNota: string;
  desta: Checkin | null;
  anteriores: Checkin[];
}) {
  const [editando, setEditando] = useState(!desta);
  const [respostas, setRespostas] = useState<Record<string, string>>(
    Object.fromEntries((desta?.respostas ?? []).map((r) => [r.chave, r.resposta])),
  );
  const [nota, setNota] = useState<number | null>(desta?.nota ?? null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  function enviar() {
    if (nota === null) return;
    setErro(null);
    iniciar(async () => {
      const r = await enviarCheckinSemanal({ respostas, nota });
      if (r.ok) {
        setEditando(false);
        setAviso(desta ? "Check-in atualizado." : "Check-in enviado. Seu professor vai responder por aqui.");
      } else setErro(r.erro);
    });
  }

  return (
    <main className="flex flex-1 flex-col">
      <Cabecalho titulo={titulo} subtitulo={`semana ${semana} da sua jornada`} />
      {aviso && <Aviso tipo="ok">{aviso}</Aviso>}

      {editando ? (
        <form
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            enviar();
          }}
        >
          {introducao && <p className="text-neutral-700">{introducao}</p>}
          {perguntas.map((p) => (
            <CampoTexto
              key={p.chave}
              id={`s-${p.chave}`}
              rotulo={p.texto}
              valor={respostas[p.chave] ?? ""}
              onChange={(v) => setRespostas((a) => ({ ...a, [p.chave]: v }))}
            />
          ))}
          <div>
            <p id="nota-semana" className="mb-3 font-semibold">
              {textoNota}
            </p>
            <EscolhaNota id="nota-semana" rotulo="Nota da semana" min={0} max={10} valor={nota} onChange={setNota} colunas={6} />
          </div>
          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          <button type="submit" className="botao-primario w-full" disabled={nota === null || enviando}>
            {enviando ? "Enviando…" : desta ? "Salvar alterações" : "Enviar ao professor"}
          </button>
        </form>
      ) : (
        desta && (
          <section className="rounded-xl bg-white p-5 shadow-sm">
            <Leitura c={desta} />
            {!desta.resposta && (
              <button type="button" onClick={() => setEditando(true)} className="botao-secundario mt-4 w-full">
                Corrigir o check-in
              </button>
            )}
          </section>
        )
      )}

      {anteriores.length > 0 && (
        <>
          <h2 className="mt-10 font-titulo text-lg font-semibold tracking-wide uppercase">Semanas anteriores</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {anteriores.map((c) => (
              <li key={c.id}>
                <details className="rounded-xl bg-white p-5 shadow-sm">
                  <summary className="cursor-pointer font-semibold">
                    Semana {c.semana} · nota {c.nota}
                    {c.resposta ? " · respondido" : ""}
                  </summary>
                  <div className="mt-4">
                    <Leitura c={c} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </>
      )}

      <Link href="/hoje" className="botao-secundario mt-8 w-full">
        Voltar para Hoje
      </Link>
    </main>
  );
}
