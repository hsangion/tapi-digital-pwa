"use client";

import Link from "next/link";

/** Peças comuns dos formulários da rotina (Diário, check-ins, práticas), no modo claro. */

export function Cabecalho({ voltar = "/hoje", titulo, subtitulo }: { voltar?: string; titulo: string; subtitulo?: string }) {
  return (
    <header className="mb-6">
      <Link href={voltar} className="text-sm text-neutral-600 underline">
        Voltar
      </Link>
      <h1 className="titulo-tela mt-3 text-3xl">{titulo}</h1>
      {subtitulo && <p className="mt-1 text-neutral-600 first-letter:uppercase">{subtitulo}</p>}
    </header>
  );
}

export function CampoTexto({
  id,
  rotulo,
  valor,
  onChange,
  linhas = 3,
  max = 2000,
  cor,
  placeholder,
}: {
  id: string;
  rotulo: string;
  valor: string;
  onChange: (v: string) => void;
  linhas?: number;
  max?: number;
  cor?: string;
  placeholder?: string;
}) {
  return (
    <label htmlFor={id} className="flex flex-col gap-2">
      <span className="flex items-center gap-2 font-semibold">
        {cor && <span className="h-4 w-1.5 shrink-0 rounded" style={{ background: cor }} aria-hidden />}
        {rotulo}
      </span>
      <textarea
        id={id}
        rows={linhas}
        maxLength={max}
        value={valor}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-neutral-300 bg-white p-3 text-base text-neutral-900 focus:outline-2 focus:outline-dourado"
      />
    </label>
  );
}

export function Aviso({ tipo, children }: { tipo: "ok" | "erro"; children: React.ReactNode }) {
  return (
    <p
      role={tipo === "ok" ? "status" : "alert"}
      className={`mt-4 rounded-lg p-3 ${tipo === "ok" ? "bg-[#efe6d6] text-[#4d3812]" : "bg-red-50 text-red-800"}`}
    >
      {children}
    </p>
  );
}
