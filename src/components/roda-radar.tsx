import { PILARES, type NotasRoda } from "@/lib/diagnostico";

type Serie = { rotulo: string; notas: NotasRoda; cor?: string };

const TAMANHO = 300;
const CENTRO = TAMANHO / 2;
const RAIO = 110;
// Corpo em cima, Mente à direita, Emoções embaixo, Propósito à esquerda.
const ANGULOS = [-90, 0, 90, 180].map((g) => (g * Math.PI) / 180);

function ponto(eixo: number, nota: number) {
  const r = (nota / 5) * RAIO;
  return [CENTRO + r * Math.cos(ANGULOS[eixo]), CENTRO + r * Math.sin(ANGULOS[eixo])] as const;
}

/**
 * Roda da Performance Integral em gráfico de radar (notas de 1 a 5 por pilar).
 * Aceita várias séries para sobrepor as rodas ao longo da jornada.
 */
export function RodaRadar({ series, titulo }: { series: Serie[]; titulo: string }) {
  const descricao = series
    .map((s) => `${s.rotulo}: ${PILARES.map((p) => `${p.nome} ${s.notas[p.chave]}`).join(", ")}`)
    .join(". ");

  return (
    <figure className="flex flex-col items-center">
      <svg
        viewBox={`-75 0 ${TAMANHO + 150} ${TAMANHO}`}
        className="w-full max-w-sm"
        role="img"
        aria-label={`${titulo}. ${descricao}.`}
      >
        {[1, 2, 3, 4, 5].map((nivel) => (
          <polygon
            key={nivel}
            points={ANGULOS.map((_, i) => ponto(i, nivel).join(",")).join(" ")}
            fill="none"
            stroke="currentColor"
            strokeOpacity={nivel === 5 ? 0.35 : 0.15}
          />
        ))}
        {PILARES.map((p, i) => {
          const [x, y] = ponto(i, 5);
          return <line key={p.chave} x1={CENTRO} y1={CENTRO} x2={x} y2={y} stroke="currentColor" strokeOpacity={0.15} />;
        })}

        {series.map((s, idx) => {
          const cor = s.cor ?? "var(--color-dourado)";
          const pontos = PILARES.map((p, i) => ponto(i, s.notas[p.chave]));
          const ultima = idx === series.length - 1;
          return (
            <g key={s.rotulo}>
              <polygon
                points={pontos.map((pt) => pt.join(",")).join(" ")}
                fill={cor}
                fillOpacity={ultima ? 0.3 : 0.08}
                stroke={cor}
                strokeWidth={ultima ? 2.5 : 1.5}
                strokeDasharray={ultima ? undefined : "4 3"}
              />
              {ultima &&
                pontos.map(([x, y], i) => (
                  <circle key={PILARES[i].chave} cx={x} cy={y} r={5} fill={PILARES[i].cor} />
                ))}
            </g>
          );
        })}

        {PILARES.map((p, i) => {
          const [x, y] = ponto(i, 5.75);
          const nota = series.at(-1)?.notas[p.chave];
          const ancora = i === 1 ? "start" : i === 3 ? "end" : "middle";
          const ajusteY = i === 0 ? -6 : i === 2 ? 14 : 4;
          return (
            <text
              key={p.chave}
              x={i === 1 ? x - 20 : i === 3 ? x + 20 : x}
              y={y + ajusteY}
              textAnchor={ancora}
              className="font-titulo"
              fontSize={19}
              fontWeight={700}
              fill={p.cor}
            >
              {p.nome.toUpperCase()}
              {nota !== undefined && ` · ${nota}`}
            </text>
          );
        })}
      </svg>
      {series.length > 1 && (
        <figcaption className="mt-2 flex flex-wrap justify-center gap-x-4 text-sm">
          {series.map((s, idx) => (
            <span key={s.rotulo}>
              {idx === series.length - 1 ? "━" : "┅"} {s.rotulo}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
