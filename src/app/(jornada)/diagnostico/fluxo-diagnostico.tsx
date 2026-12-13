"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Acoes, Erro, EscolhaNota, Progresso } from "@/components/jornada-ui";
import { RodaRadar } from "@/components/roda-radar";
import { ResultadoVitalidade } from "@/components/resultado-vitalidade";
import {
  DIMENSOES,
  PILARES,
  REFLEXOES,
  RODA_ESCALA,
  RODA_OBSERVACAO,
  VITALIDADE_CHAMADA,
  VITALIDADE_INSTRUCOES,
  VITALIDADE_OBJETIVO,
  type ChavePilar,
  type NotasRoda,
} from "@/lib/diagnostico";
import { concluirVitalidade, salvarDimensao, salvarRoda } from "../actions";

export type EtapaDiagnostico =
  | "intro"
  | "dimensao-0"
  | "dimensao-1"
  | "dimensao-2"
  | "dimensao-3"
  | "resultado"
  | "roda"
  | "roda-resultado"
  | "concluido";

const SEQUENCIA: EtapaDiagnostico[] = [
  "intro",
  "dimensao-0",
  "dimensao-1",
  "dimensao-2",
  "dimensao-3",
  "resultado",
  "roda",
  "roda-resultado",
  "concluido",
];

export function FluxoDiagnostico({
  inicio,
  notasSalvas,
  rodaSalva,
  riscoSaude,
}: {
  inicio: EtapaDiagnostico;
  notasSalvas: (number | null)[];
  rodaSalva: NotasRoda | null;
  riscoSaude: boolean;
}) {
  const router = useRouter();
  const [etapa, setEtapa] = useState<EtapaDiagnostico>(inicio);
  const [notas, setNotas] = useState(notasSalvas);
  const [roda, setRoda] = useState<Partial<NotasRoda>>(rodaSalva ?? {});
  const [reflexoes, setReflexoes] = useState(["", ""]);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const indice = SEQUENCIA.indexOf(etapa);
  const irPara = (e: EtapaDiagnostico) => {
    setErro(null);
    setEtapa(e);
    window.scrollTo({ top: 0 });
  };

  function salvar(acao: () => Promise<{ ok: true } | { ok: false; erro: string }>, depois: EtapaDiagnostico) {
    setErro(null);
    iniciar(async () => {
      const r = await acao();
      if (r.ok) irPara(depois);
      else setErro(r.erro);
    });
  }

  // ── Introdução ──
  if (etapa === "intro") {
    return (
      <main className="flex flex-1 flex-col">
        <p className="font-titulo text-lg font-semibold uppercase texto-dourado">Etapa 1 do Protocolo 4D</p>
        <h1 className="titulo-tela mt-1 text-3xl">Diagnóstico</h1>
        <p className="mt-3 text-lg leading-relaxed">
          Vamos ver de onde você está partindo. São duas ferramentas do Método T.A.P.I.:
        </p>
        <div className="cartao mt-5">
          <p className="font-titulo text-xl font-bold uppercase">1. Avaliação de Vitalidade T.A.P.I.</p>
          <p className="mt-1 italic">&ldquo;{VITALIDADE_CHAMADA}&rdquo;</p>
          <p className="mt-2 text-neutral-700">20 afirmações em 4 dimensões. Duração: 5 a 10 minutos.</p>
        </div>
        <div className="cartao mt-3">
          <p className="font-titulo text-xl font-bold uppercase">2. Roda da Performance Integral</p>
          <p className="mt-2 text-neutral-700">Uma nota de 1 a 5 para cada um dos quatro pilares.</p>
        </div>
        <p className="mt-5 text-neutral-700">
          Suas respostas são salvas a cada tela. Se precisar parar, é só voltar depois e continuar de onde
          parou.
        </p>
        <Acoes onAvancar={() => irPara("dimensao-0")} rotuloAvancar="Começar" />
      </main>
    );
  }

  // ── Dimensões da Avaliação de Vitalidade ──
  if (etapa.startsWith("dimensao-")) {
    const d = Number(etapa.at(-1));
    const dimensao = DIMENSOES[d];
    const daDimensao = notas.slice(d * 5, d * 5 + 5);
    const completa = daDimensao.every((n) => n !== null);

    const marcar = (i: number, n: number) =>
      setNotas((atual) => atual.map((v, j) => (j === d * 5 + i ? n : v)));

    return (
      <main className="flex flex-1 flex-col">
        <Progresso atual={d + 1} total={4} rotulo="Avaliação de Vitalidade" />
        <h1 className="titulo-tela text-3xl">{dimensao.nome}</h1>
        <p className="font-titulo text-xl font-semibold" style={{ color: dimensao.cor }}>
          {dimensao.subtitulo}
        </p>
        {d === 0 && (
          <>
            <p className="mt-3 text-neutral-700">
              <strong>Objetivo:</strong> {VITALIDADE_OBJETIVO}
            </p>
            <p className="mt-2 text-neutral-700">
              <strong>Instruções:</strong> {VITALIDADE_INSTRUCOES}
            </p>
          </>
        )}
        {d > 0 && <p className="mt-3 text-neutral-700">0 = &ldquo;Não é verdade para mim&rdquo; · 10 = &ldquo;É totalmente verdade para mim&rdquo;</p>}

        <ol className="mt-5 flex flex-col gap-4">
          {dimensao.afirmacoes.map((afirmacao, i) => (
            <li key={afirmacao} className="cartao">
              <p id={`af-${d}-${i}`} className="mb-3 text-lg leading-snug font-semibold">
                {afirmacao}
              </p>
              <EscolhaNota
                id={`af-${d}-${i}`}
                rotulo={afirmacao}
                min={0}
                max={10}
                valor={daDimensao[i]}
                onChange={(n) => marcar(i, n)}
                colunas={6}
              />
              <div className="mt-1 flex justify-between text-xs text-neutral-600">
                <span>Não é verdade para mim</span>
                <span>Totalmente verdade</span>
              </div>
            </li>
          ))}
        </ol>

        <p className="mt-4 text-right font-semibold">
          Subtotal {dimensao.rotuloSubtotal}: {daDimensao.reduce<number>((s, n) => s + (n ?? 0), 0)}/50
        </p>

        <Erro mensagem={erro} />
        <Acoes
          onVoltar={() => irPara(SEQUENCIA[indice - 1])}
          onAvancar={() =>
            salvar(() => salvarDimensao({ dimensao: d, notas: daDimensao as number[] }), SEQUENCIA[indice + 1])
          }
          rotuloAvancar={d === 3 ? "Ver resultado" : "Próxima"}
          desabilitado={!completa}
          enviando={enviando}
        />
      </main>
    );
  }

  // ── Resultado da Avaliação de Vitalidade ──
  if (etapa === "resultado") {
    return (
      <main className="flex flex-1 flex-col">
        <h1 className="titulo-tela text-3xl">Sua vitalidade hoje</h1>
        <ResultadoVitalidade notas={notas as number[]} />

        <h2 className="mt-8 font-titulo text-xl font-bold uppercase">Reflexão final</h2>
        <p className="text-neutral-700">Opcional. Seu professor vai ler junto com o resultado.</p>
        {REFLEXOES.map((pergunta, i) => (
          <label key={pergunta} className="mt-4 block">
            <span className="font-semibold">&ldquo;{pergunta}&rdquo;</span>
            <textarea
              value={reflexoes[i]}
              onChange={(e) => setReflexoes((r) => r.map((v, j) => (j === i ? e.target.value : v)))}
              maxLength={2000}
              rows={3}
              className="mt-2 w-full rounded-lg border border-neutral-300 bg-white p-3"
            />
          </label>
        ))}

        <Erro mensagem={erro} />
        <Acoes
          onVoltar={() => irPara("dimensao-3")}
          onAvancar={() =>
            salvar(
              () => concluirVitalidade({ reflexaoDrena: reflexoes[0], reflexao3Dias: reflexoes[1] }),
              "roda",
            )
          }
          rotuloAvancar="Concluir"
          enviando={enviando}
        />
      </main>
    );
  }

  // ── Roda da Performance ──
  if (etapa === "roda") {
    const completa = PILARES.every((p) => roda[p.chave] !== undefined);
    return (
      <main className="flex flex-1 flex-col">
        <h1 className="titulo-tela text-3xl">Roda da Performance Integral</h1>
        <p className="mt-3 text-lg leading-relaxed">Avalie cada pilar com uma nota de 1 a 5:</p>
        <ul className="cartao mt-3 flex flex-col gap-1 text-neutral-700">
          {RODA_ESCALA.map((e) => (
            <li key={e.nota}>
              <strong>{e.nota}</strong> — {e.texto}
            </li>
          ))}
        </ul>

        <ol className="mt-5 flex flex-col gap-4">
          {PILARES.map((p) => (
            <li key={p.chave} className="cartao border-l-4" style={{ borderLeftColor: p.cor }}>
              <p id={`roda-${p.chave}`} className="font-titulo text-xl font-bold uppercase">
                {p.nome} <span className="font-medium normal-case text-neutral-600">· {p.tema}</span>
              </p>
              <div className="mt-3">
                <EscolhaNota
                  id={`roda-${p.chave}`}
                  rotulo={p.nome}
                  min={1}
                  max={5}
                  valor={roda[p.chave] ?? null}
                  onChange={(n) => setRoda((r) => ({ ...r, [p.chave as ChavePilar]: n }))}
                  colunas={5}
                />
              </div>
              {roda[p.chave] !== undefined && (
                <p className="mt-2 text-sm text-neutral-700">
                  {RODA_ESCALA[(roda[p.chave] as number) - 1].texto}
                </p>
              )}
            </li>
          ))}
        </ol>

        <Erro mensagem={erro} />
        <Acoes
          onAvancar={() => salvar(() => salvarRoda(roda as NotasRoda), "roda-resultado")}
          rotuloAvancar="Ver minha roda"
          desabilitado={!completa}
          enviando={enviando}
        />
      </main>
    );
  }

  // ── Roda desenhada ──
  if (etapa === "roda-resultado") {
    const notasRoda = roda as NotasRoda;
    const menor = Math.min(...PILARES.map((p) => notasRoda[p.chave]));
    const atencao = PILARES.filter((p) => notasRoda[p.chave] === menor).map((p) => p.nome);
    return (
      <main className="flex flex-1 flex-col">
        <h1 className="titulo-tela text-3xl">Sua Roda da Performance</h1>
        <div className="cartao mt-4 text-neutral-800">
          <RodaRadar titulo="Roda da Performance Integral" series={[{ rotulo: "Início", notas: notasRoda }]} />
        </div>
        <p className="mt-5 leading-relaxed">
          Quais áreas estão fortes? Quais precisam de atenção? Hoje, o pilar com a menor nota é{" "}
          <strong>{atencao.join(" e ")}</strong>. Na etapa de Direção, você e seu professor escolhem uma
          prioridade por vez.
        </p>
        <p className="mt-3 text-neutral-700">{RODA_OBSERVACAO}</p>
        <p className="mt-3 text-neutral-700">A Roda será refeita a cada 30 dias, para comparar os desenhos.</p>
        <Acoes onVoltar={() => irPara("roda")} onAvancar={() => irPara("concluido")} />
      </main>
    );
  }

  // ── Concluído (e espaço do arquétipo) ──
  return (
    <main className="flex flex-1 flex-col">
      <h1 className="titulo-tela text-3xl">Diagnóstico concluído</h1>
      <p className="mt-3 text-lg leading-relaxed">
        Você deu o primeiro passo do Protocolo 4D. Seu professor vai ler os seus resultados e combinar com
        você a Direção das próximas semanas.
      </p>
      <div className="cartao mt-5">
        <p className="font-titulo text-xl font-bold uppercase">Seu arquétipo</p>
        <p className="mt-2 text-neutral-700">
          Em breve. A identificação do seu perfil predominante será feita junto com o seu professor.
        </p>
      </div>
      {riscoSaude && (
        <div className="cartao mt-3">
          <p className="text-neutral-700">
            Lembrete: os treinos ficam aguardando a liberação do seu professor, depois da avaliação médica.
          </p>
        </div>
      )}
      <Acoes
        onAvancar={() => {
          router.push("/hoje");
          router.refresh();
        }}
        rotuloAvancar="Ir para o Hoje"
      />
    </main>
  );
}
