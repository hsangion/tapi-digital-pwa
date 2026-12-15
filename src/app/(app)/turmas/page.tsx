import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { listarMetodosEditaveis } from "@/lib/metodo-admin";
import { listarCheckinsParaResponder } from "@/lib/rotina";
import { listarMetodos, listarProfessores, listarTurmas, MODALIDADES } from "@/lib/turmas";
import { FormularioNovaTurma } from "./formularios";
import { ResponderCheckin } from "./responder-checkin";

export const metadata = { title: "Turmas" };

/** T6 · Turmas: cada professor vê as próprias; o admin vê todas. */
export default function Turmas() {
  return (
    <main>
      <h1 className="titulo-tela text-3xl">Turmas</h1>
      <Suspense fallback={<div className="cartao mt-6 h-24" />}>
        <ListaTurmas />
      </Suspense>
    </main>
  );
}

async function ListaTurmas() {
  const usuario = await getUsuarioAtual();
  if (usuario.papel === "aluno" || !usuario.academia) redirect("/hoje");
  const academiaId = usuario.academia.id;
  const admin = usuario.papel === "admin";
  const [turmas, professores, metodos, checkins, editaveis] = await Promise.all([
    listarTurmas(academiaId),
    admin ? listarProfessores(academiaId) : [],
    listarMetodos(academiaId),
    listarCheckinsParaResponder(academiaId, usuario.id),
    listarMetodosEditaveis(academiaId),
  ]);

  return (
    <>
      <p className="mt-2 text-neutral-300">
        {admin ? "Como administrador, você vê as turmas de todos os professores." : "Você vê só as suas turmas e os seus alunos."}
      </p>
      {admin && (
        <Link href="/pessoas" className="botao-secundario mt-4 w-full">
          Cadastrar pessoas e marcar papéis
        </Link>
      )}

      <section id="checkins" className="scroll-mt-6">
        <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">
          Check-ins para responder ({checkins.length})
        </h2>
        {checkins.length === 0 ? (
          <div className="cartao mt-3">
            <p className="text-neutral-300">Nenhum check-in semanal esperando resposta.</p>
          </div>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {checkins.map((c) => (
              <ResponderCheckin key={c.id} checkin={c} />
            ))}
          </ul>
        )}
      </section>

      {editaveis.length > 0 && (
        <Link href="/metodo" className="botao-secundario mt-6 w-full">
          Editar textos e práticas do método
        </Link>
      )}

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">{admin ? "Turmas" : "Suas turmas"}</h2>
      {turmas.length === 0 ? (
        <div className="cartao mt-6">
          <p className="text-neutral-300">Nenhuma turma ainda. Crie a primeira abaixo.</p>
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {turmas.map((t) => (
            <li key={t.id}>
              <Link href={`/turmas/${t.id}`} className={`cartao flex items-center justify-between gap-3 ${t.ativa ? "" : "opacity-60"}`}>
                <span className="flex flex-col gap-1">
                  <span className="font-titulo text-xl font-bold">{t.nome}</span>
                  <span className="text-sm text-neutral-300">
                    {MODALIDADES[t.modalidade]}
                    {t.metodoNome ? ` · ${t.metodoNome}` : " · sem método"}
                    {admin && t.professorNome ? ` · ${t.professorNome}` : ""}
                    {t.ativa ? "" : " · arquivada"}
                  </span>
                </span>
                <span className="text-right text-sm text-neutral-300">
                  <span className="block font-titulo text-2xl font-bold text-white">{t.alunosAtivos}</span>
                  {t.alunosAtivos === 1 ? "aluno" : "alunos"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">Nova turma</h2>
      <FormularioNovaTurma
        professores={admin ? professores : null}
        usuarioId={usuario.id}
        metodos={metodos.map((m) => ({ id: m.id, nome: m.nome }))}
      />
    </>
  );
}
