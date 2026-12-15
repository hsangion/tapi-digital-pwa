"use client";

import { useActionState, useState, useTransition } from "react";
import { MODALIDADES, type Modalidade } from "@/lib/rotulos-turma";
import { alterarPapel, cadastrarPessoa, type EstadoCadastro } from "./actions";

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
  const [papeis, setPapeis] = useState<Papel[]>(["aluno"]);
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
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">Papéis (pode marcar mais de um)</legend>
          {(Object.keys(PAPEIS) as Papel[]).map((valor) => (
            <label key={valor} className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                name="papeis"
                value={valor}
                className="size-5 accent-dourado"
                checked={papeis.includes(valor)}
                onChange={(e) =>
                  setPapeis((atuais) =>
                    e.target.checked ? [...atuais, valor] : atuais.filter((p) => p !== valor),
                  )
                }
              />
              {PAPEIS[valor]}
            </label>
          ))}
        </fieldset>
        {papeis.includes("aluno") && (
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

/** Papéis da pessoa na academia: cada caixa liga ou desliga um papel e salva na hora. */
export function PapeisDaPessoa({ pessoaId, papeis }: { pessoaId: string; papeis: Papel[] }) {
  const [marcados, setMarcados] = useState(papeis);
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function salvar(papel: Papel, ativo: boolean) {
    const anteriores = marcados;
    setMarcados(ativo ? [...marcados, papel] : marcados.filter((p) => p !== papel));
    setErro(null);
    iniciar(async () => {
      const r = await alterarPapel({ pessoaId, papel, ativo });
      if (!r.ok) {
        setMarcados(anteriores);
        setErro(r.erro ?? "Não foi possível salvar.");
      }
    });
  }

  return (
    <fieldset className="mt-3" disabled={salvando}>
      <legend className="sr-only">Papéis</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(PAPEIS) as Papel[]).map((papel) => {
          const ativo = marcados.includes(papel);
          return (
            <label
              key={papel}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-semibold ${
                ativo ? "border-dourado text-white" : "border-grafite text-neutral-400"
              }`}
            >
              <input
                type="checkbox"
                className="size-4 accent-dourado"
                checked={ativo}
                onChange={(e) => salvar(papel, e.target.checked)}
              />
              {PAPEIS[papel]}
            </label>
          );
        })}
      </div>
      {erro && (
        <p role="alert" className="mt-2 text-sm text-[#f4c0af]">
          {erro}
        </p>
      )}
    </fieldset>
  );
}
