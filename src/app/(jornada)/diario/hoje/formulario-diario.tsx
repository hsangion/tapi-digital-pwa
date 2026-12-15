"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Aviso, Cabecalho, CampoTexto } from "@/components/rotina-ui";
import { salvarDiario } from "@/lib/acoes-rotina";
import { PILARES_PRATICA, type Pergunta } from "@/lib/metodo-conteudo";

export function FormularioDiario({
  dia,
  introducao,
  perguntas,
  campoLivre,
  respostasSalvas,
  anotacoesSalvas,
  jaSalvo,
}: {
  dia: string;
  introducao: string | null;
  perguntas: Pergunta[];
  campoLivre: string;
  respostasSalvas: Record<string, string>;
  anotacoesSalvas: string;
  jaSalvo: boolean;
}) {
  const [respostas, setRespostas] = useState<Record<string, string>>(respostasSalvas);
  const [anotacoes, setAnotacoes] = useState(anotacoesSalvas);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [enviando, iniciar] = useTransition();

  const respondidas = perguntas.filter((p) => respostas[p.chave]?.trim()).length;

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const r = await salvarDiario({ respostas, anotacoes });
      if (r.ok) setSalvo(true);
      else setErro(r.erro);
    });
  }

  if (salvo) {
    return (
      <main className="flex flex-1 flex-col">
        <Cabecalho titulo="Diário salvo" subtitulo={dia} />
        <p className="text-lg">Mais um dia de compromisso com você. Você pode voltar e editar até a meia-noite.</p>
        <div className="mt-auto flex flex-col gap-3 pt-8">
          <Link href="/hoje" className="botao-primario w-full">
            Voltar para Hoje
          </Link>
          <button type="button" onClick={() => setSalvo(false)} className="botao-secundario w-full">
            Continuar editando
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col">
      <Cabecalho titulo="Diário de hoje" subtitulo={dia} />
      {introducao && <p className="text-neutral-700">{introducao}</p>}
      <p className="mt-3 text-sm font-semibold text-neutral-600">
        {respondidas} de {perguntas.length} respondidas{jaSalvo ? " · já salvo hoje" : ""}
      </p>

      <form
        className="mt-6 flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          salvar();
        }}
      >
        {perguntas.map((p, i) => (
          <CampoTexto
            key={p.chave}
            id={`p-${p.chave}`}
            rotulo={`${i + 1}. ${p.texto}`}
            cor={p.pilar ? PILARES_PRATICA[p.pilar].cor : undefined}
            valor={respostas[p.chave] ?? ""}
            onChange={(v) => setRespostas((atual) => ({ ...atual, [p.chave]: v }))}
            linhas={2}
          />
        ))}
        <CampoTexto id="anotacoes" rotulo={campoLivre} valor={anotacoes} onChange={setAnotacoes} linhas={4} max={4000} />

        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <button type="submit" className="botao-primario w-full" disabled={enviando}>
          {enviando ? "Salvando…" : jaSalvo ? "Salvar alterações" : "Salvar o Diário"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-neutral-600">Responda o que fizer sentido hoje. Nenhuma pergunta é obrigatória.</p>
    </main>
  );
}
