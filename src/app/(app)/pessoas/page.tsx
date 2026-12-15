import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { listarPessoas } from "@/lib/pessoas";
import { chaveSecretaConfigurada } from "@/lib/supabase/admin";
import { listarTurmas, MODALIDADES } from "@/lib/turmas";
import { FormularioCadastro, PapeisDaPessoa } from "./formularios";

export const metadata = { title: "Pessoas" };

/** Pessoas (só admin): cadastrar contas, ligar e desligar papéis e ver a turma de cada aluno. */
export default function Pessoas() {
  return (
    <main>
      <Link href="/perfil" className="text-sm text-neutral-300 underline">
        Voltar ao perfil
      </Link>
      <h1 className="titulo-tela mt-4 text-3xl">Pessoas</h1>
      <Suspense fallback={<div className="cartao mt-6 h-24" />}>
        <Conteudo />
      </Suspense>
    </main>
  );
}

async function Conteudo() {
  const usuario = await getUsuarioAtual();
  if (usuario.papel !== "admin" || !usuario.academia) redirect("/hoje");
  const academiaId = usuario.academia.id;
  const [pessoas, turmas] = await Promise.all([listarPessoas(academiaId), listarTurmas(academiaId)]);
  const chaveOk = chaveSecretaConfigurada();

  return (
    <>
      <p className="mt-2 text-neutral-300">
        Cadastre alunos, professores e admins da {usuario.academia.nome}. Uma pessoa pode ter mais de um papel: um
        professor marcado também como aluno faz a própria jornada e pode ser matriculado na turma de outro professor.
        Quem você cadastra entra pelo app com o próprio e-mail, sem senha.
      </p>

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">Cadastrar pessoa</h2>
      {!chaveOk && (
        <div className="cartao mt-3 border-l-4 border-emocoes">
          <p className="text-sm">
            Para cadastrar pelo app, falta um passo único: guardar a chave secreta do Supabase na Vercel, com o nome{" "}
            <code>SUPABASE_SECRET_KEY</code>. Marcar papéis já funciona sem ela.
          </p>
        </div>
      )}
      <FormularioCadastro
        habilitado={chaveOk}
        turmas={turmas.filter((t) => t.ativa).map((t) => ({ id: t.id, nome: t.nome, modalidade: t.modalidade }))}
      />

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">
        Cadastradas ({pessoas.length})
      </h2>
      <ul className="mt-3 flex flex-col gap-3">
        {pessoas.map((p) => (
          <li key={p.id} className="cartao">
            <p className="font-semibold">
              {p.nome ?? p.email}
              {p.id === usuario.id && <span className="text-neutral-400"> (você)</span>}
            </p>
            {p.nome && <p className="text-sm break-all text-neutral-400">{p.email}</p>}
            <p className="mt-1 text-sm text-neutral-300">
              {p.turmaAtiva
                ? `Turma ${p.turmaAtiva.nome} · ${MODALIDADES[p.turmaAtiva.modalidade]}`
                : p.papeis.includes("aluno")
                  ? "Sem turma"
                  : null}
              {p.turmasComoProfessor > 0 &&
                `${p.turmaAtiva ? " · " : ""}Professor de ${p.turmasComoProfessor} ${p.turmasComoProfessor === 1 ? "turma" : "turmas"}`}
            </p>
            <PapeisDaPessoa key={p.papeis.join()} pessoaId={p.id} papeis={p.papeis} />
          </li>
        ))}
      </ul>
    </>
  );
}
