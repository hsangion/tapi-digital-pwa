import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { getConteudoMetodo } from "@/lib/metodo-admin";
import { NOMES_INSTRUMENTO, PILARES_PRATICA, type TipoInstrumento } from "@/lib/metodo-conteudo";
import { EditorEtapas, Editores } from "./formularios";

export const metadata = { title: "Método" };

function Selo({ provisorio }: { provisorio: boolean }) {
  return provisorio ? (
    <span className="shrink-0 rounded-full border border-emocoes px-2 py-0.5 text-xs font-semibold text-[#f4c0af]">Provisório</span>
  ) : (
    <span className="shrink-0 rounded-full bg-grafite px-2 py-0.5 text-xs font-semibold text-neutral-300">Aprovado</span>
  );
}

/** Conteúdo do método, editável pelo celular: etapas, perguntas dos instrumentos, práticas e editores. */
export default function PaginaMetodo({ params }: PageProps<"/metodo/[id]">) {
  return (
    <main>
      <Link href="/perfil" className="text-sm text-neutral-300 underline">
        Voltar ao perfil
      </Link>
      <Suspense fallback={<div className="cartao mt-6 h-24" />}>
        <Conteudo params={params} />
      </Suspense>
    </main>
  );
}

async function Conteudo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const usuario = await getUsuarioAtual();
  if (!usuario.academia) redirect("/hoje");
  const c = await getConteudoMetodo(id, usuario.academia.id);
  if (!c) notFound();
  const provisorios =
    c.etapas.filter((e) => e.provisorio).length +
    Object.values(c.instrumentos).filter((i) => i?.provisorio).length +
    c.praticas.filter((p) => p.ativa && p.provisorio).length;

  return (
    <>
      <h1 className="titulo-tela mt-4 text-3xl">Método {c.metodo.nome}</h1>
      <p className="mt-2 text-neutral-300">
        O que você muda aqui aparece na hora para os alunos. Jornada de {c.metodo.duracaoSemanas} semanas.
      </p>
      {provisorios > 0 && (
        <p className="cartao mt-4 border-l-4 border-emocoes text-sm">
          {provisorios} {provisorios === 1 ? "item ainda está provisório" : "itens ainda estão provisórios"}, à espera da revisão. Ao
          revisar, marque &quot;Texto aprovado&quot; antes de salvar.
        </p>
      )}

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">Etapas por semana</h2>
      <p className="mt-1 text-sm text-neutral-400">
        No T.A.P.I., as etapas do Protocolo 4D. Definem o que o aluno lê no topo da tela Hoje em cada semana.
      </p>
      <EditorEtapas metodoId={c.metodo.id} etapas={c.etapas} />

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">Perguntas</h2>
      <p className="mt-1 text-sm text-neutral-400">
        Textos do Diário (todo dia), do check-in rápido (corpo, mente e emoções, quando o aluno quiser) e do check-in
        semanal (respondido pelo professor).
      </p>
      <ul className="mt-3 flex flex-col gap-3">
        {(Object.keys(NOMES_INSTRUMENTO) as TipoInstrumento[]).map((tipo) => {
          const i = c.instrumentos[tipo];
          return (
            <li key={tipo}>
              <Link href={`/metodo/${c.metodo.id}/instrumento/${tipo}`} className="cartao flex items-center justify-between gap-3">
                <span className="flex flex-col gap-1">
                  <span className="font-titulo text-xl font-bold">{i?.nome ?? NOMES_INSTRUMENTO[tipo]}</span>
                  <span className="text-sm text-neutral-300">
                    {tipo === "checkin_rapido"
                      ? "3 escalas e o ajuste do momento"
                      : `${(i?.conteudo as { perguntas?: unknown[] } | undefined)?.perguntas?.length ?? 0} perguntas`}
                  </span>
                </span>
                {i && <Selo provisorio={i.provisorio} />}
              </Link>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">Práticas ({c.praticas.filter((p) => p.ativa).length})</h2>
      <p className="mt-1 text-sm text-neutral-400">
        Exercícios curtos dos quatro pilares, liberados pela semana da jornada. Toque numa prática para editar ou arquivar.
      </p>
      <Link href={`/metodo/${c.metodo.id}/pratica/nova`} className="botao-secundario mt-3 w-full">
        Nova prática
      </Link>
      <ul className="mt-3 flex flex-col gap-2">
        {c.praticas.map((p) => (
          <li key={p.id}>
            <Link
              href={`/metodo/${c.metodo.id}/pratica/${p.id}`}
              className={`cartao flex items-center gap-3 py-3 ${p.ativa ? "" : "opacity-50"}`}
            >
              <span className={`w-1.5 self-stretch rounded ${PILARES_PRATICA[p.pilar].classe}`} aria-hidden />
              <span className="flex flex-1 flex-col">
                <span className="font-semibold">{p.titulo}</span>
                <span className="text-xs text-neutral-400">
                  {PILARES_PRATICA[p.pilar].nome} · semana {p.semanaLiberacao}
                  {p.ativa ? "" : " · arquivada"}
                </span>
              </span>
              {p.ativa && <Selo provisorio={p.provisorio} />}
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">Quem edita</h2>
      <Editores metodoId={c.metodo.id} administra={c.administra} editores={c.editores} convidaveis={c.convidaveis} />
    </>
  );
}
