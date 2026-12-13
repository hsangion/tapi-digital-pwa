import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";

export const metadata = { title: "Perfil" };

const PAPEIS = { aluno: "Aluno", treinador: "Treinador", admin: "Administrador" };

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
  return (
    <dl className="cartao mt-6 flex flex-col gap-3">
      <div>
        <dt className="text-sm text-neutral-400">Nome</dt>
        <dd>{usuario.nome ?? "Não informado"}</dd>
      </div>
      <div>
        <dt className="text-sm text-neutral-400">E-mail</dt>
        <dd className="break-all">{usuario.email}</dd>
      </div>
      <div>
        <dt className="text-sm text-neutral-400">Perfil</dt>
        <dd>{PAPEIS[usuario.papel]}</dd>
      </div>
    </dl>
  );
}
