import Link from "next/link";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { diasSeguidos, formatarDia } from "@/lib/metodo-conteudo";
import { getJornada, listarDiarios } from "@/lib/rotina";

export const metadata = { title: "Diário" };

/** A6 · Diário: dias seguidos, o Diário de hoje e o histórico por data. */
export default function Diario() {
  return (
    <main>
      <h1 className="titulo-tela text-3xl">Diário</h1>
      <Suspense fallback={<div className="cartao mt-6 h-32" />}>
        <Conteudo />
      </Suspense>
    </main>
  );
}

async function Conteudo() {
  const usuario = await getUsuarioAtual();
  const jornada = usuario.academia ? await getJornada(usuario.id, usuario.academia.id) : null;
  if (!jornada?.metodo) {
    return (
      <div className="cartao mt-6">
        <p className="text-neutral-300">O Diário faz parte de um método. Sua turma ainda não tem método definido.</p>
      </div>
    );
  }
  const diarios = await listarDiarios(usuario.id, jornada.academiaId);
  const seguidos = diasSeguidos(
    diarios.map((d) => d.dia),
    jornada.hoje,
  );
  const deHoje = diarios.find((d) => d.dia === jornada.hoje);

  return (
    <>
      <p className="mt-2 text-neutral-300">O Diário T.A.P.I. transforma intenção em compromisso diário.</p>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="cartao">
          <p className="font-titulo text-4xl font-bold text-dourado">{seguidos}</p>
          <p className="text-sm text-neutral-300">{seguidos === 1 ? "dia seguido" : "dias seguidos"}</p>
        </div>
        <div className="cartao">
          <p className="font-titulo text-4xl font-bold">{diarios.length}</p>
          <p className="text-sm text-neutral-300">{diarios.length === 1 ? "dia preenchido" : "dias preenchidos"}</p>
        </div>
      </div>

      <Link href="/diario/hoje" className="botao-primario mt-6 w-full">
        {deHoje ? "Rever o Diário de hoje" : "Preencher o Diário de hoje"}
      </Link>
      {deHoje && <p className="mt-2 text-center text-sm text-neutral-400">Você pode editar até a meia-noite.</p>}

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">Dias anteriores</h2>
      {diarios.filter((d) => d.dia !== jornada.hoje).length === 0 ? (
        <div className="cartao mt-3">
          <p className="text-neutral-300">Seus Diários aparecem aqui, por data.</p>
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {diarios
            .filter((d) => d.dia !== jornada.hoje)
            .map((d) => (
              <li key={d.id}>
                <details className="cartao">
                  <summary className="cursor-pointer font-semibold first-letter:uppercase">{formatarDia(d.dia, true)}</summary>
                  <dl className="mt-4 flex flex-col gap-3">
                    {d.respostas
                      .filter((r) => r.resposta)
                      .map((r) => (
                        <div key={r.chave}>
                          <dt className="text-sm text-neutral-400">{r.pergunta}</dt>
                          <dd className="whitespace-pre-line">{r.resposta}</dd>
                        </div>
                      ))}
                    {d.anotacoes && (
                      <div>
                        <dt className="text-sm text-neutral-400">Anotações</dt>
                        <dd className="whitespace-pre-line">{d.anotacoes}</dd>
                      </div>
                    )}
                  </dl>
                </details>
              </li>
            ))}
        </ul>
      )}
      <p className="mt-6 text-sm text-neutral-400">Só você e quem acompanha você na academia (seu professor) leem o seu Diário.</p>
    </>
  );
}
