"use client";

import { useState, useTransition } from "react";
import { Aviso, Cabecalho, CampoTexto } from "@/components/rotina-ui";
import { marcarPraticaFeita } from "@/lib/acoes-rotina";
import { PILARES_PRATICA, type Pratica } from "@/lib/metodo-conteudo";

export function DetalhePratica({
  pratica,
  liberada,
  feitaHoje,
  reflexaoHoje,
  vezes,
}: {
  pratica: Pratica;
  liberada: boolean;
  feitaHoje: boolean;
  reflexaoHoje: string;
  vezes: number;
}) {
  const info = PILARES_PRATICA[pratica.pilar];
  const [reflexao, setReflexao] = useState(reflexaoHoje);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  function marcar() {
    setErro(null);
    iniciar(async () => {
      const r = await marcarPraticaFeita({ praticaId: pratica.id, reflexao });
      if (r.ok) setAviso(feitaHoje ? "Reflexão atualizada." : "Prática marcada como feita hoje.");
      else setErro(r.erro);
    });
  }

  return (
    <main className="flex flex-1 flex-col">
      <Cabecalho voltar="/praticas" titulo={pratica.titulo} />
      <p className="-mt-3 mb-4 flex items-center gap-2 text-sm font-semibold">
        <span className="h-3 w-3 rounded-full" style={{ background: info.cor }} aria-hidden />
        {info.nome}
        {pratica.duracaoMin ? ` · ${pratica.duracaoMin} min` : ""}
        {vezes > 0 ? ` · você já fez ${vezes}x` : ""}
      </p>

      {pratica.midiaUrl && pratica.formato === "video" && (
        <video controls preload="none" src={pratica.midiaUrl} className="mb-4 w-full rounded-lg bg-black" />
      )}
      {pratica.midiaUrl && pratica.formato === "audio" && (
        <audio controls preload="none" src={pratica.midiaUrl} className="mb-4 w-full" />
      )}

      <article className="rounded-xl bg-white p-5 text-[17px] leading-relaxed shadow-sm">
        {pratica.conteudo.split(/\n{2,}/).map((paragrafo, i) => (
          <p key={i} className="mt-3 whitespace-pre-line first:mt-0">
            {paragrafo}
          </p>
        ))}
      </article>

      {liberada ? (
        <div className="mt-8 flex flex-col gap-4">
          <CampoTexto
            id="reflexao"
            rotulo="Como foi? (opcional)"
            placeholder="Uma frase sobre o que você percebeu."
            valor={reflexao}
            onChange={setReflexao}
            max={2000}
          />
          {aviso && <Aviso tipo="ok">{aviso}</Aviso>}
          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          <button type="button" onClick={marcar} className="botao-primario w-full" disabled={enviando}>
            {enviando ? "Salvando…" : feitaHoje || aviso ? "Salvar reflexão" : "Marcar como feita"}
          </button>
        </div>
      ) : (
        <p className="mt-8 rounded-lg bg-neutral-200 p-4 text-neutral-700">
          Esta prática é liberada na semana {pratica.semanaLiberacao} da sua jornada.
        </p>
      )}
    </main>
  );
}
