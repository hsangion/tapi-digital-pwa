import Link from "next/link";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { listarMetodosEditaveis } from "@/lib/metodo-admin";
import { getMeuProfessor, MODALIDADES } from "@/lib/turmas";
import { SeletorAcademia } from "./seletor-academia";

export const metadata = { title: "Perfil" };

const PAPEIS = { aluno: "Aluno", professor: "Professor", admin: "Administrador" };

/** A11 · Perfil (versão da fundação). */
export default function Perfil() {
  return (
    <main>
      <h1 className="titulo-tela text-3xl">Perfil</h1>
      <Suspense fallback={<div className="cartao mt-6 h-24" />}>
        <DadosPerfil />
      </Suspense>
      <form action="/auth/sair" method="post" className="mt-6">
        <button type="submit" className="botao-secundario w-full">
          Sair
        </button>
      </form>
    </main>
  );
}

async function DadosPerfil() {
  const usuario = await getUsuarioAtual();
  const [meuProfessor, editaveis] = await Promise.all([
    usuario.papeis.includes("aluno") ? getMeuProfessor(usuario.academia?.id ?? null) : null,
    usuario.academia ? listarMetodosEditaveis(usuario.academia.id) : [],
  ]);
  return (
    <>
    <dl className="cartao mt-6 flex flex-col gap-3">
      <div>
        <dt className="text-sm text-neutral-400">Nome</dt>
        <dd>{usuario.nome ?? "Não informado"}</dd>
      </div>
      <div>
        <dt className="text-sm text-neutral-400">E-mail</dt>
        <dd className="break-all">{usuario.email}</dd>
      </div>
      {usuario.academia && (
        <div>
          <dt className="text-sm text-neutral-400">Academia</dt>
          <dd>{usuario.academia.nome}</dd>
        </div>
      )}
      <div>
        <dt className="text-sm text-neutral-400">{usuario.papeis.length > 1 ? "Papéis" : "Papel"}</dt>
        <dd>{usuario.papeis.length ? usuario.papeis.map((p) => PAPEIS[p]).join(", ") : PAPEIS.aluno}</dd>
      </div>
      {meuProfessor && (
        <>
          <div>
            <dt className="text-sm text-neutral-400">Seu professor</dt>
            <dd>{meuProfessor.professorNome ?? "A definir"}</dd>
          </div>
          <div>
            <dt className="text-sm text-neutral-400">Turma</dt>
            <dd>
              {meuProfessor.turmaNome} · {MODALIDADES[meuProfessor.modalidade]}
              {meuProfessor.metodoNome ? ` · método ${meuProfessor.metodoNome}` : ""}
            </dd>
          </div>
        </>
      )}
    </dl>
    {usuario.academias.length > 1 && usuario.academia && (
      <SeletorAcademia atual={usuario.academia.id} academias={usuario.academias} />
    )}
    {usuario.papel !== "aluno" && (
      <Link href="/turmas" className="botao-secundario mt-6 w-full">
        Ver turmas e alunos
      </Link>
    )}
    {editaveis.length > 0 && (
      <Link href="/metodo" className="botao-secundario mt-3 w-full">
        Editar textos e práticas do método
      </Link>
    )}
    {usuario.papel === "admin" && (
      <Link href="/pessoas" className="botao-secundario mt-3 w-full">
        Cadastrar pessoas e marcar papéis
      </Link>
    )}
    </>
  );
}
