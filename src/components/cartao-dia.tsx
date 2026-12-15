import Link from "next/link";

/** Cartão da tela Hoje: mostra se está feito ou pendente; tocar abre a tela correspondente. */
export function CartaoDia({
  href,
  titulo,
  detalhe,
  feito,
  cor = "bg-dourado",
  rotuloEstado,
}: {
  href?: string;
  titulo: string;
  detalhe: string;
  feito: boolean | null; // null = não se aplica (ex.: em breve)
  cor?: string;
  rotuloEstado?: string;
}) {
  const estado = rotuloEstado ?? (feito ? "Feito" : feito === false ? "Pendente" : "Em breve");
  const conteudo = (
    <>
      <span className={`w-1.5 self-stretch rounded ${cor}`} aria-hidden />
      <span className="flex flex-1 flex-col gap-1">
        <span className="font-titulo text-xl font-bold">{titulo}</span>
        <span className="text-sm text-neutral-300">{detalhe}</span>
      </span>
      <span
        className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
          feito ? "bg-dourado text-white" : feito === false ? "border border-neutral-500 text-neutral-200" : "text-neutral-400"
        }`}
      >
        {feito && (
          <svg className="mr-1 inline" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
            <path d="M5 12l5 5L20 7" />
          </svg>
        )}
        {estado}
      </span>
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="cartao flex items-center gap-4">
          {conteudo}
        </Link>
      ) : (
        <div className="cartao flex items-center gap-4 opacity-70">{conteudo}</div>
      )}
    </li>
  );
}
