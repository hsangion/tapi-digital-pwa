"use client";

import { useTransition } from "react";
import type { Academia } from "@/lib/auth";
import { trocarAcademia } from "../sessao-actions";

/** Para quem tem papel em mais de uma academia: escolhe em qual está trabalhando agora. */
export function SeletorAcademia({ atual, academias }: { atual: string; academias: Academia[] }) {
  const [trocando, iniciar] = useTransition();
  return (
    <label className="cartao mt-6 flex flex-col gap-2">
      <span className="text-sm font-semibold">Academia em uso</span>
      <select
        className="campo"
        defaultValue={atual}
        disabled={trocando}
        onChange={(e) => {
          const id = e.target.value;
          iniciar(() => trocarAcademia(id));
        }}
      >
        {academias.map((a) => (
          <option key={a.id} value={a.id}>
            {a.nome}
          </option>
        ))}
      </select>
    </label>
  );
}
