import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { listarMetodosEditaveis } from "@/lib/metodo-admin";

export const metadata = { title: "Método" };

/** Métodos que a pessoa pode editar. Com um só, vai direto para ele. */
export default function Metodos() {
  return (
    <main>
      <h1 className="titulo-tela text-3xl">Método</h1>
      <Suspense fallback={<div className="cartao mt-6 h-24" />}>
        <Lista />
      </Suspense>
    </main>
  );
}

async function Lista() {
  const usuario = await getUsuarioAtual();
  if (!usuario.academia) redirect("/hoje");
  const metodos = await listarMetodosEditaveis(usuario.academia.id);
  if (metodos.length === 1) redirect(`/metodo/${metodos[0].id}`);
  if (metodos.length === 0) {
    return (
      <div className="cartao mt-6">
        <p className="text-neutral-300">Você ainda não edita nenhum método. Peça a um administrador para convidar você.</p>
      </div>
    );
  }
  return (
    <ul className="mt-6 flex flex-col gap-3">
      {metodos.map((m) => (
        <li key={m.id}>
          <Link href={`/metodo/${m.id}`} className="cartao block font-titulo text-xl font-bold">
            {m.nome}
          </Link>
        </li>
      ))}
    </ul>
  );
}
