"use client";

import { useActionState, useState, useTransition } from "react";
import { MODALIDADES, type Modalidade } from "@/lib/rotulos-turma";
import { cadastrarPessoa, trocarPapel, type EstadoCadastro } from "./actions";

type Papel = "aluno" | "professor" | "admin";

const PAPEIS: Record<Papel, string> = { aluno: "Aluno", professor: "Professor", admin: "Administrador" };
const INICIAL: EstadoCadastro = { ok: false, mensagem: null };

export function FormularioCadastro({
  habilitado,
  turmas,
}: {
  habilitado: boolean;
  turmas: { id: string; nome: string; modalidade: Modalidade }[];
}) {
  const [estado, enviar, enviando] = useActionState(cadastrarPessoa, INICIAL);
  const [papel, setPapel] = useState<Papel>("aluno");
  const [turmaId, setTurmaId] = useState("");
  const turma = turmas.find((t) => t.id === turmaId);

  return (
    <form action={enviar} className="cartao mt-3 flex flex-col gap-4">
      <fieldset disabled={!habilitado || enviando} className="flex flex-col gap-4 disabled:opacity-60">
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Nome</span>
          <input name="nome" className="campo" required minLength={2} maxLength={120} autoComplete="off" />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold">E-mail</span>
          <input
            name="email"
            type="email"
            inputMode="email"
            autoComplete="off"
            className="campo"
            required
            placeholder="pessoa@exemplo.com"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Papel</span>
          <select name="papel" className="campo" value={papel} onChange={(e) => setPapel(e.target.value as Papel)}>
            {Object.entries(PAPEIS).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </label>
        {papel === "aluno" && (
          <>
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold">Matricular na turma (opcional)</span>
              <select name="turma_id" className="campo" value={turmaId} onChange={(e) => setTurmaId(e.target.value)}>
                <option value="">Não matricular agora</option>
                {turmas.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nome}
                  </option>
                ))}
              </select>
            </label>
            {turma && (
              <label className="flex flex-col gap-2">
                <span className="text-sm font-semibold">Modalidade</span>
                <select key={turma.id} name="modalidade" className="campo" defaultValue={turma.modalidade}>
                  {Object.entries(MODALIDADES).map(([valor, rotulo]) => (
                    <option key={valor} value={valor}>
                      {rotulo}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
      </fieldset>
      {estado.mensagem && (
        <p role={estado.ok ? "status" : "alert"} className={`text-sm ${estado.ok ? "text-neutral-300" : "text-[#f4c0af]"}`}>
          {estado.mensagem}
        </p>
      )}
      <button type="submit" className="botao-primario" disabled={!habilitado || enviando}>
        {enviando ? "Cadastrando…" : "Cadastrar"}
      </button>
    </form>
  );
}

/** Papel da pessoa, salvo ao trocar. */
export function SeletorPapel({ pessoaId, papel }: { pessoaId: string; papel: Papel }) {
  const [valor, setValor] = useState(papel);
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function salvar(novo: Papel) {
    const anterior = valor;
    setValor(novo);
    setErro(null);
    iniciar(async () => {
      const r = await trocarPapel({ pessoaId, papel: novo });
      if (!r.ok) {
        setValor(anterior);
        setErro(r.erro ?? "Não foi possível salvar.");
      }
    });
  }

  return (
    <div className="mt-3">
      <select
        aria-label="Papel"
        className="campo"
        value={valor}
        disabled={salvando}
        onChange={(e) => salvar(e.target.value as Papel)}
      >
        {Object.entries(PAPEIS).map(([v, rotulo]) => (
          <option key={v} value={v}>
            {rotulo}
          </option>
        ))}
      </select>
      {erro && (
        <p role="alert" className="mt-2 text-sm text-[#f4c0af]">
          {erro}
        </p>
      )}
    </div>
  );
}
