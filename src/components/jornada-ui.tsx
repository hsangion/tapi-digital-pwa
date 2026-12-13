"use client";

/** Peças comuns das telas de boas-vindas e diagnóstico. */

export function Progresso({ atual, total, rotulo }: { atual: number; total: number; rotulo: string }) {
  return (
    <div className="mb-6">
      <p className="text-sm font-semibold text-neutral-600">
        {rotulo} · {atual} de {total}
      </p>
      <div
        className="mt-2 flex gap-1.5"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={atual}
        aria-label={rotulo}
      >
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded ${i < atual ? "bg-dourado" : "bg-neutral-300"}`}
          />
        ))}
      </div>
    </div>
  );
}

export function Acoes({
  onVoltar,
  onAvancar,
  rotuloAvancar = "Continuar",
  desabilitado = false,
  enviando = false,
}: {
  onVoltar?: () => void;
  onAvancar: () => void;
  rotuloAvancar?: string;
  desabilitado?: boolean;
  enviando?: boolean;
}) {
  return (
    <div className="mt-auto flex gap-3 pt-8">
      {onVoltar && (
        <button type="button" onClick={onVoltar} className="botao-secundario flex-1" disabled={enviando}>
          Voltar
        </button>
      )}
      <button
        type="button"
        onClick={onAvancar}
        className="botao-primario flex-[2]"
        disabled={desabilitado || enviando}
      >
        {enviando ? "Salvando…" : rotuloAvancar}
      </button>
    </div>
  );
}

export function Erro({ mensagem }: { mensagem: string | null }) {
  if (!mensagem) return null;
  return (
    <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-800">
      {mensagem}
    </p>
  );
}

/** Escolha de nota em botões grandes (área de toque de 44 px ou mais). */
export function EscolhaNota({
  id,
  rotulo,
  min,
  max,
  valor,
  onChange,
  colunas,
}: {
  id: string;
  rotulo: string;
  min: number;
  max: number;
  valor: number | null;
  onChange: (n: number) => void;
  colunas: number;
}) {
  const opcoes = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div role="radiogroup" aria-labelledby={id} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` }}>
      {opcoes.map((n) => {
        const marcado = valor === n;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={marcado}
            aria-label={`${rotulo}: nota ${n}`}
            onClick={() => onChange(n)}
            className={`min-h-11 rounded-lg border text-lg font-bold transition-colors ${
              marcado
                ? "border-dourado bg-dourado text-white"
                : "border-neutral-300 bg-white text-neutral-800 hover:border-dourado"
            }`}
          >
            {n}
          </button>
        );
      })}
    </div>
  );
}
