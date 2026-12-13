import { DIMENSOES, FAIXAS, VITALIDADE_AVISO, faixaDoTotal } from "@/lib/diagnostico";

/** Resultado da Avaliação de Vitalidade: total 0-200, faixa do e-book e subtotal por dimensão. */
export function ResultadoVitalidade({ notas }: { notas: number[] }) {
  const subtotais = DIMENSOES.map((_, d) => notas.slice(d * 5, d * 5 + 5).reduce((s, n) => s + n, 0));
  const total = subtotais.reduce((s, n) => s + n, 0);
  const faixa = FAIXAS[faixaDoTotal(total)];

  return (
    <>
      <div className="cartao mt-4 text-center">
        <p className="font-titulo text-6xl font-bold texto-dourado">
          {total}
          <span className="text-2xl opacity-60">/200</span>
        </p>
        <p className="mt-2 font-titulo text-2xl font-bold uppercase">{faixa.nome}</p>
        <p className="text-sm opacity-75">{faixa.intervalo} pontos</p>
        <p className="mt-3 leading-relaxed">{faixa.texto}</p>
      </div>

      <ul className="mt-4 flex flex-col gap-3">
        {DIMENSOES.map((d, i) => (
          <li key={d.chave} className="cartao">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">
                {d.nome} <span className="font-normal opacity-75">· {d.subtitulo}</span>
              </span>
              <span className="font-titulo text-xl font-bold">{subtotais[i]}/50</span>
            </div>
            <div className="mt-2 h-2 rounded bg-neutral-400/30" aria-hidden>
              <div className="h-2 rounded" style={{ width: `${(subtotais[i] / 50) * 100}%`, background: d.cor }} />
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-sm leading-relaxed opacity-75">{VITALIDADE_AVISO}</p>
    </>
  );
}
