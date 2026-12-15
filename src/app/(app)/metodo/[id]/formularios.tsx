"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  PILARES_PRATICA,
  type ChavePilarPratica,
  type ConteudoCheckinRapido,
  type Etapa,
  type Pergunta,
  type Pratica,
  type TipoInstrumento,
} from "@/lib/metodo-conteudo";
import { convidarEditor, removerEditor, salvarEtapas, salvarInstrumento, salvarPratica } from "../actions";

type Estado = { ok: boolean; texto: string } | null;

function Mensagem({ estado }: { estado: Estado }) {
  if (!estado) return null;
  return (
    <p role={estado.ok ? "status" : "alert"} className={`text-sm ${estado.ok ? "text-neutral-300" : "text-[#f4c0af]"}`}>
      {estado.texto}
    </p>
  );
}

function Rotulo({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-semibold">{children}</span>;
}

/** Explica o que o campo muda para o aluno e para que serve. */
function Ajuda({ children }: { children: React.ReactNode }) {
  return <span className="text-xs leading-snug text-neutral-400">{children}</span>;
}

/** Bloco de explicação no topo de cada formulário. */
function Explicacao({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-cinza/60 p-3 text-sm leading-relaxed text-neutral-300">{children}</div>;
}

const AREA = "w-full rounded-lg border border-cinza bg-[#141414] p-3 text-base text-white focus:outline-2 focus:outline-dourado";

function Aprovado({ valor, onChange }: { valor: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" checked={valor} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-dourado" />
      <span className="flex flex-col">
        <span>Texto aprovado (deixa de ser provisório)</span>
        <Ajuda>Só para controle da revisão. O aluno vê o mesmo texto, aprovado ou não.</Ajuda>
      </span>
    </label>
  );
}

/** Usa a ação e mostra o resultado. */
function useSalvar() {
  const [estado, setEstado] = useState<Estado>(null);
  const [enviando, iniciar] = useTransition();
  function salvar(acao: () => Promise<{ ok: boolean; mensagem?: string; erro?: string }>, depois?: () => void) {
    setEstado(null);
    iniciar(async () => {
      const r = await acao();
      setEstado(r.ok ? { ok: true, texto: r.mensagem ?? "Salvo." } : { ok: false, texto: r.erro ?? "Erro." });
      if (r.ok) depois?.();
    });
  }
  return { estado, enviando, salvar };
}

// ── Etapas ──────────────────────────────────────────────────────

export function EditorEtapas({ metodoId, etapas }: { metodoId: string; etapas: Etapa[] }) {
  const [lista, setLista] = useState(etapas);
  const [aprovado, setAprovado] = useState(etapas.every((e) => !e.provisorio));
  const { estado, enviando, salvar } = useSalvar();

  function mudar(i: number, campo: Partial<Etapa>) {
    setLista((atual) => atual.map((e, j) => (j === i ? { ...e, ...campo } : e)));
  }

  return (
    <form
      className="cartao mt-3 flex flex-col gap-5"
      onSubmit={(ev) => {
        ev.preventDefault();
        salvar(() =>
          salvarEtapas({
            metodoId,
            aprovado,
            etapas: lista.map((e) => ({
              id: e.id,
              nome: e.nome,
              descricao: e.descricao ?? "",
              semanaInicio: e.semanaInicio,
              semanaFim: e.semanaFim,
            })),
          }),
        );
      }}
    >
      <Explicacao>
        As etapas dividem as semanas da jornada. O aluno vê no topo da tela Hoje o nome da etapa da semana dele
        (&quot;Semana 3 de 13 · Direção&quot;) e a descrição logo abaixo. Mudar as etapas não libera nem esconde
        práticas: cada prática tem a sua própria semana.
      </Explicacao>
      {lista.map((e, i) => (
        <fieldset key={e.id} className="flex flex-col gap-2 border-b border-cinza/50 pb-4 last:border-0 last:pb-0">
          <legend className="sr-only">Etapa {e.ordem}</legend>
          <div className="flex items-end gap-2">
            <label className="flex flex-1 flex-col gap-1">
              <Rotulo>{e.ordem}ª etapa</Rotulo>
              <input className="campo" value={e.nome} maxLength={40} onChange={(ev) => mudar(i, { nome: ev.target.value })} />
            </label>
            <label className="flex w-16 flex-col gap-1">
              <Rotulo>De</Rotulo>
              <input
                className="campo px-2 text-center"
                type="number"
                inputMode="numeric"
                min={1}
                value={e.semanaInicio}
                onChange={(ev) => mudar(i, { semanaInicio: Number(ev.target.value) })}
                aria-label={`Semana inicial de ${e.nome}`}
              />
            </label>
            <label className="flex w-16 flex-col gap-1">
              <Rotulo>Até</Rotulo>
              <input
                className="campo px-2 text-center"
                type="number"
                inputMode="numeric"
                min={1}
                value={e.semanaFim}
                onChange={(ev) => mudar(i, { semanaFim: Number(ev.target.value) })}
                aria-label={`Semana final de ${e.nome}`}
              />
            </label>
          </div>
          <textarea
            className={AREA}
            rows={2}
            maxLength={1000}
            value={e.descricao ?? ""}
            onChange={(ev) => mudar(i, { descricao: ev.target.value })}
            aria-label={`Descrição de ${e.nome}`}
          />
          {i === 0 && (
            <Ajuda>
              Nome: aparece no Hoje ao lado da semana. De/Até: semanas da jornada em que a etapa vale, contadas a partir
              do início da matrícula (semana 1 = primeiros 7 dias). Depois da última semana, o aluno continua na última
              etapa. Descrição: frase curta que o aluno lê abaixo da barra de semanas.
            </Ajuda>
          )}
        </fieldset>
      ))}
      <Aprovado valor={aprovado} onChange={setAprovado} />
      <Mensagem estado={estado} />
      <button type="submit" className="botao-primario w-full" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar etapas"}
      </button>
    </form>
  );
}

// ── Perguntas (Diário e check-in semanal) ───────────────────────

function ListaPerguntas({
  perguntas,
  onChange,
  comPilar,
}: {
  perguntas: Pergunta[];
  onChange: (p: Pergunta[]) => void;
  comPilar: boolean;
}) {
  function mudar(i: number, campo: Partial<Pergunta>) {
    onChange(perguntas.map((p, j) => (j === i ? { ...p, ...campo } : p)));
  }
  function mover(i: number, d: -1 | 1) {
    const j = i + d;
    if (j < 0 || j >= perguntas.length) return;
    const nova = [...perguntas];
    [nova[i], nova[j]] = [nova[j], nova[i]];
    onChange(nova);
  }
  return (
    <ol className="flex flex-col gap-4">
      <li>
        <Explicacao>
          Perguntas que o aluno responde{comPilar ? " no Diário, todos os dias" : " no check-in semanal, uma vez por semana"}.
          Nenhuma é obrigatória. Um texto novo vale a partir do próximo registro: os registros antigos guardam a
          pergunta como estava quando o aluno respondeu.
          {comPilar ? "" : " O professor lê as respostas e responde na tela Turmas."}
        </Explicacao>
      </li>
      {perguntas.map((p, i) => (
        <li key={p.chave || `nova-${i}`} className="flex flex-col gap-2">
          <label className="flex flex-col gap-1">
            <Rotulo>Pergunta {i + 1}</Rotulo>
            <textarea className={AREA} rows={2} maxLength={300} value={p.texto} onChange={(e) => mudar(i, { texto: e.target.value })} />
          </label>
          {i === 0 && (
            <Ajuda>
              {comPilar ? "Pilar: define a cor da marca ao lado da pergunta e prepara os relatórios por pilar. " : ""}
              As setas mudam a ordem em que o aluno vê as perguntas. Tirar uma pergunta não apaga o que já foi respondido.
            </Ajuda>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {comPilar && (
              <select
                className="campo w-auto flex-1"
                value={p.pilar ?? ""}
                onChange={(e) => mudar(i, { pilar: (e.target.value || undefined) as ChavePilarPratica | undefined })}
                aria-label={`Pilar da pergunta ${i + 1}`}
              >
                <option value="">Sem pilar</option>
                {Object.entries(PILARES_PRATICA).map(([chave, info]) => (
                  <option key={chave} value={chave}>
                    {info.nome}
                  </option>
                ))}
              </select>
            )}
            <button type="button" className="min-h-11 rounded-lg border border-cinza px-3" onClick={() => mover(i, -1)} aria-label={`Subir a pergunta ${i + 1}`}>
              ↑
            </button>
            <button type="button" className="min-h-11 rounded-lg border border-cinza px-3" onClick={() => mover(i, 1)} aria-label={`Descer a pergunta ${i + 1}`}>
              ↓
            </button>
            <button
              type="button"
              className="min-h-11 rounded-lg border border-cinza px-3 text-[#f4c0af]"
              onClick={() => onChange(perguntas.filter((_, j) => j !== i))}
            >
              Tirar
            </button>
          </div>
        </li>
      ))}
      <li>
        <button type="button" className="botao-secundario w-full" onClick={() => onChange([...perguntas, { chave: "", texto: "" }])}>
          Adicionar pergunta
        </button>
      </li>
    </ol>
  );
}

export type InstrumentoEditavel = {
  tipo: TipoInstrumento;
  nome: string;
  introducao: string | null;
  conteudo: Record<string, unknown>;
  provisorio: boolean;
};

export function EditorInstrumento({ metodoId, instrumento }: { metodoId: string; instrumento: InstrumentoEditavel }) {
  const router = useRouter();
  const c = instrumento.conteudo;
  const [nome, setNome] = useState(instrumento.nome);
  const [introducao, setIntroducao] = useState(instrumento.introducao ?? "");
  const [perguntas, setPerguntas] = useState<Pergunta[]>((c.perguntas as Pergunta[]) ?? []);
  const [campoLivre, setCampoLivre] = useState((c.campo_livre as string) ?? "");
  const [textoNota, setTextoNota] = useState((c.nota as string) ?? "");
  const [escalas, setEscalas] = useState<ConteudoCheckinRapido["escalas"]>((c.escalas as ConteudoCheckinRapido["escalas"]) ?? []);
  const [rotulos, setRotulos] = useState<string[]>((c.rotulos as string[]) ?? ["", "", "", "", ""]);
  const [perguntaAberta, setPerguntaAberta] = useState((c.pergunta_aberta as string) ?? "");
  const [aprovado, setAprovado] = useState(!instrumento.provisorio);
  const { estado, enviando, salvar } = useSalvar();
  const tipo = instrumento.tipo;

  return (
    <form
      className="mt-6 flex flex-col gap-6"
      onSubmit={(ev) => {
        ev.preventDefault();
        salvar(
          () =>
            salvarInstrumento({
              metodoId,
              tipo,
              nome,
              introducao,
              perguntas,
              campoLivre,
              textoNota,
              escalas,
              rotulos,
              perguntaAberta,
              aprovado,
            }),
          () => router.refresh(),
        );
      }}
    >
      <label className="flex flex-col gap-2">
        <Rotulo>Nome que o aluno vê</Rotulo>
        <input className="campo" value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} />
        <Ajuda>Título da tela do aluno. O cartão na tela Hoje continua com o nome padrão.</Ajuda>
      </label>
      <label className="flex flex-col gap-2">
        <Rotulo>Texto de abertura</Rotulo>
        <textarea className={AREA} rows={3} maxLength={1000} value={introducao} onChange={(e) => setIntroducao(e.target.value)} />
        <Ajuda>Aparece no topo da tela, antes das perguntas. Serve para lembrar o aluno do porquê do registro.</Ajuda>
      </label>

      {tipo !== "checkin_rapido" && (
        <ListaPerguntas perguntas={perguntas} onChange={setPerguntas} comPilar={tipo === "diario"} />
      )}
      {tipo === "diario" && (
        <label className="flex flex-col gap-2">
          <Rotulo>Campo livre no final</Rotulo>
          <input className="campo" value={campoLivre} maxLength={100} onChange={(e) => setCampoLivre(e.target.value)} />
          <Ajuda>Título do último campo, de texto livre, para o que não coube nas perguntas.</Ajuda>
        </label>
      )}
      {tipo === "checkin_semanal" && (
        <label className="flex flex-col gap-2">
          <Rotulo>Pergunta da nota (0 a 10)</Rotulo>
          <input className="campo" value={textoNota} maxLength={200} onChange={(e) => setTextoNota(e.target.value)} />
          <Ajuda>Pergunta acima da escala de 0 a 10. A nota é obrigatória e aparece para o professor junto das respostas.</Ajuda>
        </label>
      )}
      {tipo === "checkin_rapido" && (
        <>
          <Explicacao>
            O aluno marca de 1 a 5 como estão corpo, mente e emoções, quantas vezes quiser no dia. As três escalas são
            fixas, porque cada uma vira um número guardado para acompanhar a evolução. Aqui você muda só as palavras.
          </Explicacao>
          {escalas.map((e, i) => (
            <label key={e.chave} className="flex flex-col gap-2">
              <Rotulo>Pergunta de {PILARES_PRATICA[e.chave].nome}</Rotulo>
              <input
                className="campo"
                value={e.texto}
                maxLength={200}
                onChange={(ev) => setEscalas(escalas.map((x, j) => (j === i ? { ...x, texto: ev.target.value } : x)))}
              />
            </label>
          ))}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 flex flex-col text-sm font-semibold">
              Rótulos da escala, do 1 ao 5
              <Ajuda>Palavras que aparecem embaixo de cada número, do pior (1) ao melhor (5).</Ajuda>
            </legend>
            {rotulos.map((r, i) => (
              <input
                key={i}
                className="campo"
                value={r}
                maxLength={30}
                aria-label={`Rótulo da nota ${i + 1}`}
                onChange={(ev) => setRotulos(rotulos.map((x, j) => (j === i ? ev.target.value : x)))}
              />
            ))}
          </fieldset>
          <label className="flex flex-col gap-2">
            <Rotulo>Pergunta aberta (opcional para o aluno)</Rotulo>
            <input className="campo" value={perguntaAberta} maxLength={200} onChange={(e) => setPerguntaAberta(e.target.value)} />
            <Ajuda>Campo de texto depois das escalas. O aluno pode deixar em branco.</Ajuda>
          </label>
        </>
      )}

      <Aprovado valor={aprovado} onChange={setAprovado} />
      <Mensagem estado={estado} />
      <button type="submit" className="botao-primario w-full" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar"}
      </button>
      <p className="text-sm text-neutral-400">
        Os registros antigos guardam a pergunta como estava quando o aluno respondeu.
      </p>
    </form>
  );
}

// ── Prática ─────────────────────────────────────────────────────

export function EditorPratica({ metodoId, pratica }: { metodoId: string; pratica: Pratica | null }) {
  const router = useRouter();
  const [p, setP] = useState({
    pilar: pratica?.pilar ?? "mente",
    titulo: pratica?.titulo ?? "",
    resumo: pratica?.resumo ?? "",
    conteudo: pratica?.conteudo ?? "",
    formato: pratica?.formato ?? "texto",
    midiaUrl: pratica?.midiaUrl ?? "",
    duracaoMin: pratica?.duracaoMin ?? 5,
    semanaLiberacao: pratica?.semanaLiberacao ?? 1,
    ordem: pratica?.ordem ?? 0,
  });
  const [aprovado, setAprovado] = useState(pratica ? !pratica.provisorio : false);
  const { estado, enviando, salvar } = useSalvar();

  function enviar(ativa: boolean) {
    salvar(async () => {
      const r = await salvarPratica({ metodoId, id: pratica?.id ?? null, ...p, ativa, aprovado });
      if (r.ok && !pratica && r.id) router.replace(`/metodo/${metodoId}/pratica/${r.id}`);
      return r;
    });
  }

  return (
    <form
      className="mt-6 flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        enviar(pratica?.ativa ?? true);
      }}
    >
      <Explicacao>
        As práticas aparecem na tela Práticas e uma delas é sugerida no Hoje, a cada dia. O aluno marca como feita e
        pode escrever como foi. Mudanças valem na hora.
      </Explicacao>
      <label className="flex flex-col gap-2">
        <Rotulo>Pilar</Rotulo>
        <select className="campo" value={p.pilar} onChange={(e) => setP({ ...p, pilar: e.target.value as ChavePilarPratica })}>
          {Object.entries(PILARES_PRATICA).map(([chave, info]) => (
            <option key={chave} value={chave}>
              {info.nome}
            </option>
          ))}
        </select>
        <Ajuda>Define a cor do cartão e o filtro da tela Práticas.</Ajuda>
      </label>
      <label className="flex flex-col gap-2">
        <Rotulo>Título</Rotulo>
        <input className="campo" value={p.titulo} maxLength={80} onChange={(e) => setP({ ...p, titulo: e.target.value })} />
      </label>
      <label className="flex flex-col gap-2">
        <Rotulo>Resumo (uma linha)</Rotulo>
        <input className="campo" value={p.resumo} maxLength={300} onChange={(e) => setP({ ...p, resumo: e.target.value })} />
        <Ajuda>Aparece na lista, abaixo do título, para o aluno decidir se quer fazer.</Ajuda>
      </label>
      <label className="flex flex-col gap-2">
        <Rotulo>Passo a passo</Rotulo>
        <textarea className={AREA} rows={8} maxLength={8000} value={p.conteudo} onChange={(e) => setP({ ...p, conteudo: e.target.value })} />
        <Ajuda>O texto que o aluno lê ao abrir a prática. Deixe uma linha em branco entre os parágrafos.</Ajuda>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-2">
          <Rotulo>Duração (min)</Rotulo>
          <input
            className="campo"
            type="number"
            inputMode="numeric"
            min={1}
            max={180}
            value={p.duracaoMin}
            onChange={(e) => setP({ ...p, duracaoMin: Number(e.target.value) })}
          />
          <Ajuda>Só informa o aluno, na lista e no Hoje.</Ajuda>
        </label>
        <label className="flex flex-col gap-2">
          <Rotulo>Libera na semana</Rotulo>
          <input
            className="campo"
            type="number"
            inputMode="numeric"
            min={1}
            max={104}
            value={p.semanaLiberacao}
            onChange={(e) => setP({ ...p, semanaLiberacao: Number(e.target.value) })}
          />
          <Ajuda>Antes dessa semana da jornada, a prática fica em &quot;Nas próximas semanas&quot;, sem abrir.</Ajuda>
        </label>
      </div>
      <label className="flex flex-col gap-2">
        <Rotulo>Formato</Rotulo>
        <select className="campo" value={p.formato} onChange={(e) => setP({ ...p, formato: e.target.value as Pratica["formato"] })}>
          <option value="texto">Texto</option>
          <option value="audio">Áudio (link)</option>
          <option value="video">Vídeo (link)</option>
        </select>
        <Ajuda>Áudio e vídeo tocam dentro do app, acima do passo a passo.</Ajuda>
      </label>
      {p.formato !== "texto" && (
        <label className="flex flex-col gap-2">
          <Rotulo>Link do {p.formato === "audio" ? "áudio" : "vídeo"} (https://)</Rotulo>
          <input className="campo" type="url" value={p.midiaUrl} onChange={(e) => setP({ ...p, midiaUrl: e.target.value })} />
          <Ajuda>
            Precisa ser o link direto do arquivo (terminando em .mp3, .m4a ou .mp4). Links de página do YouTube ou do
            Google Drive não tocam aqui.
          </Ajuda>
        </label>
      )}
      <Aprovado valor={aprovado} onChange={setAprovado} />
      <Mensagem estado={estado} />
      <button type="submit" className="botao-primario w-full" disabled={enviando}>
        {enviando ? "Salvando…" : pratica ? "Salvar prática" : "Criar prática"}
      </button>
      {pratica && (
        <button type="button" className="botao-secundario w-full" disabled={enviando} onClick={() => enviar(!pratica.ativa)}>
          {pratica.ativa ? "Arquivar (some para os alunos)" : "Reativar"}
        </button>
      )}
      {pratica?.ativa && (
        <Ajuda>Arquivar tira a prática da lista dos alunos. O histórico de quem já fez continua guardado.</Ajuda>
      )}
    </form>
  );
}

// ── Editores ────────────────────────────────────────────────────

export function Editores({
  metodoId,
  administra,
  editores,
  convidaveis,
}: {
  metodoId: string;
  administra: boolean;
  editores: { id: string; nome: string }[];
  convidaveis: { id: string; nome: string }[];
}) {
  const [escolhido, setEscolhido] = useState("");
  const { estado, enviando, salvar } = useSalvar();
  return (
    <div className="cartao mt-3 flex flex-col gap-4">
      <p className="text-sm text-neutral-300">
        Administradores da academia autora sempre editam. Convide aqui quem mais pode editar (por exemplo, o criador do
        método).
      </p>
      {editores.length > 0 && (
        <ul className="flex flex-col gap-2">
          {editores.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3">
              <span>{e.nome}</span>
              {administra && (
                <button
                  type="button"
                  className="min-h-11 rounded-lg border border-cinza px-3 text-sm"
                  disabled={enviando}
                  onClick={() => salvar(() => removerEditor({ metodoId, perfilId: e.id }))}
                >
                  Remover
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {administra && convidaveis.length > 0 && (
        <div className="flex gap-2">
          <select className="campo flex-1" value={escolhido} onChange={(e) => setEscolhido(e.target.value)} aria-label="Pessoa da equipe">
            <option value="">Escolha da equipe…</option>
            {convidaveis.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="botao-primario"
            disabled={!escolhido || enviando}
            onClick={() => salvar(() => convidarEditor({ metodoId, perfilId: escolhido }), () => setEscolhido(""))}
          >
            Convidar
          </button>
        </div>
      )}
      <Mensagem estado={estado} />
    </div>
  );
}
