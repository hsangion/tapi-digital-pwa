/**
 * Monograma provisório "MS". Trocar pelo logo oficial da academia
 * (arquivo vetorial) quando o Michel enviar.
 */
export function Logo({ tamanho = 96 }: { tamanho?: number }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 100 100"
      role="img"
      aria-label="Movimento e Saúde Integrada"
    >
      <circle cx="50" cy="50" r="46" fill="none" stroke="#9F752D" strokeWidth="3" />
      <text
        x="50"
        y="62"
        textAnchor="middle"
        fontFamily="var(--font-barlow), sans-serif"
        fontWeight="700"
        fontSize="36"
        fill="#9F752D"
      >
        MS
      </text>
    </svg>
  );
}
