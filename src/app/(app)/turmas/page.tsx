import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { listarMetodos, listarProfessores, listarTurmas, MODALIDADES } from "@/lib/turmas";
import { FormularioNovaTurma } from "./formularios";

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
  const [turmas, professores, metodos] = await Promise.all([
    listarTurmas(academiaId),
    admin ? listarProfessores(academiaId) : [],
    listarMetodos(academiaId),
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

      {turmas.length === 0 ? (
        <div className="cartao mt-6">
          <p className="text-neutral-300">Nenhuma turma ainda. Crie a primeira abaixo.</p>
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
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
