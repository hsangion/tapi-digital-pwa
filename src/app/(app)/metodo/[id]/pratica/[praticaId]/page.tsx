import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { getConteudoMetodo } from "@/lib/metodo-admin";
import { EditorPratica } from "../../formularios";

export const metadata = { title: "Prática do método" };

/** Cria ("nova") ou edita uma prática dos pilares. */
export default function PaginaPratica({ params }: PageProps<"/metodo/[id]/pratica/[praticaId]">) {
  return (
    <main>
      <Suspense fallback={<div className="cartao mt-6 h-24" />}>
        <Conteudo params={params} />
      </Suspense>
    </main>
  );
}

async function Conteudo({ params }: { params: Promise<{ id: string; praticaId: string }> }) {
  const { id, praticaId } = await params;
  const nova = praticaId === "nova";
  if (!/^[0-9a-f-]{36}$/i.test(id) || (!nova && !/^[0-9a-f-]{36}$/i.test(praticaId))) notFound();
  const usuario = await getUsuarioAtual();
  if (!usuario.academia) redirect("/hoje");
  const c = await getConteudoMetodo(id, usuario.academia.id);
  if (!c) notFound();
  const pratica = nova ? null : (c.praticas.find((p) => p.id === praticaId) ?? null);
  if (!nova && !pratica) notFound();

  return (
    <>
      <Link href={`/metodo/${id}`} className="text-sm text-neutral-300 underline">
        Voltar ao método {c.metodo.nome}
      </Link>
      <h1 className="titulo-tela mt-4 text-3xl">{pratica ? pratica.titulo : "Nova prática"}</h1>
      <EditorPratica key={pratica?.id ?? "nova"} metodoId={id} pratica={pratica} />
    </>
  );
}
