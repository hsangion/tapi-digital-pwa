"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { Acoes, Erro, Progresso } from "@/components/jornada-ui";
import { Logo } from "@/components/logo";
import { PERGUNTAS_SAUDE, PILARES } from "@/lib/diagnostico";
import { aceitarTermos, salvarQuestionarioSaude } from "../actions";

const ETAPAS = ["metodo", "jornada", "professor", "instalar", "termos", "saude"] as const;
type Etapa = (typeof ETAPAS)[number] | "risco";

export function FluxoBoasVindas({ nome, inicio }: { nome: string | null; inicio: Etapa }) {
  const router = useRouter();
  const [etapa, setEtapa] = useState<Etapa>(inicio);
  const indice = ETAPAS.indexOf(etapa as (typeof ETAPAS)[number]);

  const irPara = (e: Etapa) => {
    setEtapa(e);
    window.scrollTo({ top: 0 });
  };
  const anterior = indice > 0 ? () => irPara(ETAPAS[indice - 1]) : undefined;
  const proxima = () => irPara(ETAPAS[indice + 1]);

  return (
    <main className="flex flex-1 flex-col">
      {etapa !== "risco" && <Progresso atual={indice + 1} total={ETAPAS.length} rotulo="Boas-vindas" />}

      {etapa === "metodo" && (
        <>
          <div className="flex justify-center rounded-xl bg-preto py-6">
            <Logo tamanho={64} />
          </div>
          <h1 className="titulo-tela mt-6 text-3xl">{nome ? `Boas-vindas, ${nome}!` : "Boas-vindas!"}</h1>
          <p className="mt-3 text-lg leading-relaxed">
            Na MS Digital, sua jornada segue o Método T.A.P.I., Treinamento de Alta Performance Integral,
            criado por Michel Sangion. Ele cuida de você por inteiro, em quatro pilares que se influenciam:
          </p>
          <ul className="mt-5 flex flex-col gap-3">
            {PILARES.map((p) => (
              <li key={p.chave} className="cartao border-l-4" style={{ borderLeftColor: p.cor }}>
                <p className="font-titulo text-xl font-bold uppercase">
                  {p.nome} <span className="font-medium normal-case text-neutral-600">· {p.tema}</span>
                </p>
                <p className="mt-1 text-neutral-700">{p.texto}</p>
              </li>
            ))}
          </ul>
          <Acoes onAvancar={proxima} />
        </>
      )}

      {etapa === "jornada" && (
        <>
          <h1 className="titulo-tela text-3xl">Sua jornada de 90 dias</h1>
          <p className="mt-3 text-lg leading-relaxed">
            Durante 13 semanas você segue o Protocolo 4D, quatro etapas que guiam a sua evolução:
          </p>
          <ol className="mt-5 flex flex-col gap-3">
            {[
              ["Diagnóstico", "Entender o seu momento atual. É o que você vai fazer logo depois destas telas."],
              ["Direção", "Definir metas de curto e médio prazo e microcompromissos realistas."],
              ["Disciplina", "Criar rotinas integradas, com treino, Diário T.A.P.I. e check-ins regulares."],
              ["Desenvolvimento", "Avaliar a jornada, celebrar conquistas e ganhar autonomia."],
            ].map(([titulo, texto], i) => (
              <li key={titulo} className="cartao flex gap-4">
                <span className="font-titulo text-3xl font-bold texto-dourado">{i + 1}</span>
                <span>
                  <span className="block font-titulo text-xl font-bold uppercase">{titulo}</span>
                  <span className="text-neutral-700">{texto}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-neutral-700">
            A disciplina aqui não significa rigidez: a constância nasce de compromissos possíveis.
          </p>
          <Acoes onVoltar={anterior} onAvancar={proxima} />
        </>
      )}

      {etapa === "professor" && (
        <>
          <h1 className="titulo-tela text-3xl">Você não está sozinho</h1>
          <p className="mt-3 text-lg leading-relaxed">
            Um professor acompanha você durante toda a jornada, seja on-line, presencial ou dos dois jeitos.
          </p>
          <ul className="mt-5 flex flex-col gap-3">
            {[
              "Monta e ajusta o seu plano de treino.",
              "Responde aos seus check-ins semanais.",
              "Corrige a execução dos exercícios pelos vídeos que você enviar.",
              "Define com você as metas e os microcompromissos de cada etapa.",
            ].map((t) => (
              <li key={t} className="cartao">{t}</li>
            ))}
          </ul>
          <p className="mt-5 text-neutral-700">
            O que você registra no Diário é visto apenas por você e pelo seu professor.
          </p>
          <Acoes onVoltar={anterior} onAvancar={proxima} />
        </>
      )}

      {etapa === "instalar" && <Instalacao onVoltar={anterior!} onAvancar={proxima} />}

      {etapa === "termos" && <Termos onVoltar={anterior!} onAvancar={proxima} />}

      {etapa === "saude" && (
        <QuestionarioSaude
          onVoltar={inicio === "saude" ? undefined : anterior}
          onConcluir={(risco) => (risco ? irPara("risco") : router.push("/diagnostico"))}
        />
      )}

      {etapa === "risco" && (
        <>
          <h1 className="titulo-tela text-3xl">Antes de treinar, fale com um médico</h1>
          <p className="mt-4 text-lg leading-relaxed">
            Pelas suas respostas, é importante ter uma avaliação médica antes de começar os treinos.
            Isso é um cuidado com você, não um impedimento para a jornada.
          </p>
          <div className="cartao mt-5 flex flex-col gap-2">
            <p>Os treinos ficam aguardando a liberação do seu professor.</p>
            <p>Seu professor será avisado e vai conversar com você sobre os próximos passos.</p>
            <p>Enquanto isso, você pode seguir com o diagnóstico e as práticas dos outros pilares.</p>
          </div>
          <Acoes onAvancar={() => router.push("/diagnostico")} rotuloAvancar="Seguir para o diagnóstico" />
        </>
      )}
    </main>
  );
}

// ── Instalação ───────────────────────────────────────────────────────────────

type Plataforma = "instalado" | "iphone" | "android" | "outro";

function detectarPlataforma(): Plataforma {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "instalado";
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iphone";
  if (/Android/i.test(ua)) return "android";
  return "outro";
}

type EventoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// O navegador avisa uma vez que o app pode ser instalado; guardamos o aviso para o botão.
let eventoInstalar: EventoInstalar | null = null;
const ouvintes = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    eventoInstalar = e as EventoInstalar;
    ouvintes.forEach((f) => f());
  });
}
function assinarInstalar(f: () => void) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

function Instalacao({ onVoltar, onAvancar }: { onVoltar: () => void; onAvancar: () => void }) {
  const plataforma = useSyncExternalStore(
    () => () => {},
    detectarPlataforma,
    () => null,
  );
  const podeInstalar = useSyncExternalStore(assinarInstalar, () => eventoInstalar !== null, () => false);
  const [instalado, setInstalado] = useState(false);

  async function instalar() {
    if (!eventoInstalar) return;
    await eventoInstalar.prompt();
    const { outcome } = await eventoInstalar.userChoice;
    if (outcome === "accepted") setInstalado(true);
  }

  return (
    <>
      <h1 className="titulo-tela text-3xl">Tenha o app no celular</h1>
      <p className="mt-3 text-lg leading-relaxed">
        Com o app na tela inicial, você abre o T.A.P.I. com um toque e recebe os lembretes do treino e do
        Diário.
      </p>

      {(plataforma === "instalado" || instalado) && (
        <div className="cartao mt-5">
          <p className="font-semibold">Pronto! O app já está instalado neste aparelho.</p>
        </div>
      )}

      {plataforma === "iphone" && !instalado && (
        <ol className="cartao mt-5 flex list-decimal flex-col gap-3 pl-10">
          <li>Abra esta página no <strong>Safari</strong>.</li>
          <li>
            Toque no botão <strong>Compartilhar</strong> (o quadrado com a seta para cima), na barra do
            Safari.
          </li>
          <li>
            Role as opções e toque em <strong>Adicionar à Tela de Início</strong>.
          </li>
          <li>
            Toque em <strong>Adicionar</strong>. O ícone MS aparece na sua tela inicial.
          </li>
        </ol>
      )}

      {(plataforma === "android" || plataforma === "outro") && !instalado && (
        <div className="cartao mt-5 flex flex-col gap-3">
          {podeInstalar ? (
            <button type="button" onClick={instalar} className="botao-primario">
              Instalar o app
            </button>
          ) : (
            <p>
              No Chrome, toque no menu <strong>⋮</strong> e depois em <strong>Instalar app</strong> ou{" "}
              <strong>Adicionar à tela inicial</strong>.
            </p>
          )}
        </div>
      )}

      <p className="mt-5 text-neutral-700">
        Você pode instalar depois, se preferir. As notificações serão ativadas mais adiante, já com o app
        instalado.
      </p>
      <Acoes onVoltar={onVoltar} onAvancar={onAvancar} />
    </>
  );
}

// ── Termos e consentimento (LGPD) ────────────────────────────────────────────

function Termos({ onVoltar, onAvancar }: { onVoltar: () => void; onAvancar: () => void }) {
  const [aceitaTermos, setAceitaTermos] = useState(false);
  const [consente, setConsente] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  function continuar() {
    setErro(null);
    iniciar(async () => {
      const r = await aceitarTermos({ aceitaTermos, consenteDadosSaude: consente });
      if (r.ok) onAvancar();
      else setErro(r.erro);
    });
  }

  return (
    <>
      <h1 className="titulo-tela text-3xl">Seus dados e seus cuidados</h1>
      <div className="cartao mt-4 flex flex-col gap-3 leading-relaxed">
        <p>
          <strong>A MS Digital e o Método T.A.P.I. não substituem atendimento médico ou psicológico.</strong> Se você tem
          alguma condição de saúde ou está passando por um momento difícil, procure também um profissional
          de saúde.
        </p>
        <p>
          Durante a jornada, você vai registrar informações sobre o seu corpo, a sua saúde e as suas
          emoções. Pela Lei Geral de Proteção de Dados (LGPD), esses são dados sensíveis e só são usados
          com o seu consentimento.
        </p>
        <p>
          Esses dados servem apenas para acompanhar a sua jornada. Eles são vistos somente por você, pelo
          professor que acompanha você na plataforma e pela equipe responsável pela MS Digital (Movimento e
          Saúde Integrada). Seu professor pode ser da academia ou um professor parceiro que aplica o Método
          T.A.P.I. Seus dados não são vendidos nem compartilhados com terceiros. Você pode pedir uma cópia ou a exclusão dos seus dados a qualquer
          momento.
        </p>
      </div>

      <label className="mt-5 flex min-h-11 items-start gap-3">
        <input
          type="checkbox"
          checked={aceitaTermos}
          onChange={(e) => setAceitaTermos(e.target.checked)}
          className="mt-1 size-6 shrink-0 accent-dourado"
        />
        <span>Li e aceito os termos de uso e a política de privacidade da MS Digital.</span>
      </label>
      <label className="mt-3 flex min-h-11 items-start gap-3">
        <input
          type="checkbox"
          checked={consente}
          onChange={(e) => setConsente(e.target.checked)}
          className="mt-1 size-6 shrink-0 accent-dourado"
        />
        <span>
          Autorizo o uso dos meus dados de saúde e emocionais para o acompanhamento da minha jornada, como
          descrito acima.
        </span>
      </label>

      <Erro mensagem={erro} />
      <Acoes
        onVoltar={onVoltar}
        onAvancar={continuar}
        rotuloAvancar="Aceitar e continuar"
        desabilitado={!aceitaTermos || !consente}
        enviando={enviando}
      />
    </>
  );
}

// ── Questionário de saúde (PAR-Q) ────────────────────────────────────────────

function QuestionarioSaude({
  onVoltar,
  onConcluir,
}: {
  onVoltar?: () => void;
  onConcluir: (risco: boolean) => void;
}) {
  const [respostas, setRespostas] = useState<(boolean | null)[]>(() => PERGUNTAS_SAUDE.map(() => null));
  const [observacao, setObservacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const completo = respostas.every((r) => r !== null);
  const algumSim = respostas.includes(true);

  function responder(i: number, valor: boolean) {
    setRespostas((atual) => atual.map((r, j) => (j === i ? valor : r)));
  }

  function enviar() {
    setErro(null);
    iniciar(async () => {
      const r = await salvarQuestionarioSaude({ respostas: respostas as boolean[], observacao });
      if (r.ok) onConcluir(r.risco);
      else setErro(r.erro);
    });
  }

  return (
    <>
      <h1 className="titulo-tela text-3xl">Prontidão para atividade física</h1>
      <p className="mt-3 leading-relaxed text-neutral-700">
        Antes de começar os treinos, responda com sinceridade. Se tiver dúvida, responda &quot;Sim&quot;.
      </p>
      <ol className="mt-5 flex flex-col gap-3">
        {PERGUNTAS_SAUDE.map((pergunta, i) => (
          <li key={i} className="cartao">
            <p id={`saude-${i}`} className="leading-relaxed">
              <span className="font-bold">{i + 1}.</span> {pergunta}
            </p>
            <div role="radiogroup" aria-labelledby={`saude-${i}`} className="mt-3 grid grid-cols-2 gap-2">
              {[
                [true, "Sim"],
                [false, "Não"],
              ].map(([valor, rotulo]) => {
                const marcado = respostas[i] === valor;
                return (
                  <button
                    key={rotulo as string}
                    type="button"
                    role="radio"
                    aria-checked={marcado}
                    onClick={() => responder(i, valor as boolean)}
                    className={`min-h-11 rounded-lg border text-lg font-semibold ${
                      marcado
                        ? "border-dourado bg-dourado text-white"
                        : "border-neutral-300 bg-white text-neutral-800"
                    }`}
                  >
                    {rotulo as string}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>

      {algumSim && (
        <label className="mt-5 block">
          <span className="font-semibold">Quer contar mais ao seu professor? (opcional)</span>
          <textarea
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            maxLength={1000}
            rows={3}
            className="mt-2 w-full rounded-lg border border-neutral-300 bg-white p-3"
          />
        </label>
      )}

      <Erro mensagem={erro} />
      <Acoes
        onVoltar={onVoltar}
        onAvancar={enviar}
        rotuloAvancar="Enviar respostas"
        desabilitado={!completo}
        enviando={enviando}
      />
    </>
  );
}
