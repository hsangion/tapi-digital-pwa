import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { getTurma, listarMetodos, listarProfessores, MODALIDADES, type AlunoDaTurma } from "@/lib/turmas";
import { AjustesMatricula, AjustesTurma, BotaoLiberarTreino, FormularioMatricula } from "../formularios";

export const metadata = { title: "Turma" };

const ETAPAS: Record<AlunoDaTurma["etapa"], string> = {
  "boas-vindas": "Ainda não fez as boas-vindas",
  diagnostico: "Fazendo o diagnóstico",
  "em-jornada": "Diagnóstico concluído",
};

/** T6 · Turma: alunos, modalidade e situação de cada matrícula, e nova matrícula. */
export default function Turma({ params }: PageProps<"/turmas/[id]">) {
  return (
    <main>
      <Link href="/turmas" className="text-sm text-neutral-300 underline">
        Voltar às turmas
      </Link>
      <Suspense fallback={<div className="cartao mt-6 h-24" />}>
        <Conteudo params={params} />
      </Suspense>
    </main>
  );
}

async function Conteudo({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await getUsuarioAtual();
  if (usuario.papel === "aluno" || !usuario.academia) redirect("/hoje");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const academiaId = usuario.academia.id;
  const admin = usuario.papel === "admin";
  const [turma, professores, metodos] = await Promise.all([
    getTurma(id),
    admin ? listarProfessores(academiaId) : null,
    listarMetodos(academiaId),
  ]);
  if (!turma) notFound();

  const atuais = turma.alunos.filter((a) => a.status !== "encerrada");
  const encerrados = turma.alunos.filter((a) => a.status === "encerrada");

  return (
    <>
      <h1 className="titulo-tela mt-4 text-3xl">{turma.nome}</h1>
      <p className="mt-2 text-neutral-300">
        {MODALIDADES[turma.modalidade]}
        {turma.metodoNome ? ` · método ${turma.metodoNome}` : " · sem método"}
        {turma.professorNome ? ` · professor ${turma.professorNome}` : ""}
        {turma.ativa ? "" : " · arquivada"}
      </p>

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">
        Alunos ({atuais.length})
      </h2>
      {atuais.length === 0 ? (
        <div className="cartao mt-3">
          <p className="text-neutral-300">Nenhum aluno matriculado. Use o formulário abaixo.</p>
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {atuais.map((a) => (
            <CartaoAluno key={a.matriculaId} aluno={a} />
          ))}
        </ul>
      )}

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">Matricular aluno</h2>
      <FormularioMatricula turmaId={turma.id} modalidadeTurma={turma.modalidade} />

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">Turma</h2>
      <AjustesTurma
        key={`${turma.professorId}-${turma.ativa}-${turma.metodoId}`}
        turmaId={turma.id}
        ativa={turma.ativa}
        professorId={turma.professorId}
        professores={professores}
        metodoId={turma.metodoId}
        metodos={metodos.map((m) => ({ id: m.id, nome: m.nome }))}
      />

      {encerrados.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer font-titulo text-lg font-semibold tracking-wide uppercase">
            Matrículas encerradas ({encerrados.length})
          </summary>
          <ul className="mt-3 flex flex-col gap-3">
            {encerrados.map((a) => (
              <CartaoAluno key={a.matriculaId} aluno={a} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function CartaoAluno({ aluno }: { aluno: AlunoDaTurma }) {
  return (
    <li className={`cartao ${aluno.aguardaLiberacao && aluno.status !== "encerrada" ? "border-l-4 border-emocoes" : ""}`}>
      <p className="font-semibold">{aluno.nome ?? aluno.email}</p>
      {aluno.nome && <p className="text-sm break-all text-neutral-400">{aluno.email}</p>}
      <p className="mt-1 text-sm text-neutral-300">
        {ETAPAS[aluno.etapa]} · desde {new Date(`${aluno.inicio}T12:00:00`).toLocaleDateString("pt-BR")}
      </p>
      {aluno.aguardaLiberacao && aluno.status !== "encerrada" && aluno.questionarioId !== null && (
        <>
          <p className="mt-3 text-sm">
            Marcou risco no questionário de saúde. O treino fica bloqueado até a avaliação médica.
          </p>
          <BotaoLiberarTreino questionarioId={aluno.questionarioId} />
        </>
      )}
      <AjustesMatricula matriculaId={aluno.matriculaId} modalidade={aluno.modalidade} status={aluno.status} />
    </li>
  );
}
