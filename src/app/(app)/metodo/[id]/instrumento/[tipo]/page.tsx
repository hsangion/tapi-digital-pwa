import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { getConteudoMetodo } from "@/lib/metodo-admin";
import { NOMES_INSTRUMENTO, type TipoInstrumento } from "@/lib/metodo-conteudo";
import { EditorInstrumento, type InstrumentoEditavel } from "../../formularios";

export const metadata = { title: "Perguntas do método" };

/** Edita os textos do Diário, do check-in rápido ou do check-in semanal. */
export default function PaginaInstrumento({ params }: PageProps<"/metodo/[id]/instrumento/[tipo]">) {
  return (
    <main>
      <Suspense fallback={<div className="cartao mt-6 h-24" />}>
        <Conteudo params={params} />
      </Suspense>
    </main>
  );
}

async function Conteudo({ params }: { params: Promise<{ id: string; tipo: string }> }) {
  const { id, tipo } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(tipo in NOMES_INSTRUMENTO)) notFound();
  const usuario = await getUsuarioAtual();
  if (!usuario.academia) redirect("/hoje");
  const c = await getConteudoMetodo(id, usuario.academia.id);
  const instrumento = c?.instrumentos[tipo as TipoInstrumento];
  if (!c || !instrumento) notFound();

  return (
    <>
      <Link href={`/metodo/${id}`} className="text-sm text-neutral-300 underline">
        Voltar ao método {c.metodo.nome}
      </Link>
      <h1 className="titulo-tela mt-4 text-3xl">{NOMES_INSTRUMENTO[tipo as TipoInstrumento]}</h1>
      <EditorInstrumento metodoId={id} instrumento={instrumento as unknown as InstrumentoEditavel} />
    </>
  );
}
