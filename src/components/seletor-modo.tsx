"use client";

import { useTransition } from "react";
import { trocarModo } from "@/app/(app)/sessao-actions";
import type { Modo } from "@/lib/auth";

const OPCOES: { modo: Modo; rotulo: string }[] = [
  { modo: "aluno", rotulo: "Minha jornada" },
  { modo: "equipe", rotulo: "Meus alunos" },
];

/** Para quem é aluno e também professor ou admin: escolhe como usar o app agora. */
export function SeletorModo({ modo }: { modo: Modo }) {
  const [trocando, iniciar] = useTransition();
  return (
    <div role="group" aria-label="Usar o app como" className="mb-5 flex rounded-full border border-grafite p-1">
      {OPCOES.map((o) => {
        const ativo = o.modo === modo;
        return (
          <button
            key={o.modo}
            type="button"
            aria-pressed={ativo}
            disabled={trocando}
            onClick={() => !ativo && iniciar(() => trocarModo(o.modo))}
            className={`min-h-10 flex-1 rounded-full text-sm font-semibold transition-colors ${
              ativo ? "bg-dourado text-preto" : "text-neutral-300"
            } disabled:opacity-70`}
          >
            {o.rotulo}
          </button>
        );
      })}
    </div>
  );
}
