import type { Metadata } from "next";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { getCheckinSemanalInstrumento, getJornada, listarCheckinsSemanais } from "@/lib/rotina";
import { SemMetodo } from "../sem-metodo";
import { CheckinSemanal } from "./checkin-semanal";

export const metadata: Metadata = { title: "Check-in semanal" };

/** A10 · Check-in semanal: o aluno conta como foi a semana e lê a resposta do professor. */
export default function PaginaCheckinSemanal() {
  return (
    <Suspense fallback={<p className="mt-10 text-center text-neutral-600">Carregando…</p>}>
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  const usuario = await getUsuarioAtual();
  const jornada = usuario.academia ? await getJornada(usuario.id, usuario.academia.id) : null;
  if (!jornada?.metodo) return <SemMetodo titulo="Check-in semanal" />;
  const [instrumento, checkins] = await Promise.all([
    getCheckinSemanalInstrumento(jornada.metodo.id),
    listarCheckinsSemanais(usuario.id, jornada.academiaId),
  ]);
  if (!instrumento) return <SemMetodo titulo="Check-in semanal" />;
  const desta = checkins.find((c) => c.semana === jornada.semana) ?? null;

  return (
    <CheckinSemanal
      semana={jornada.semana}
      titulo={instrumento.nome}
      introducao={instrumento.introducao}
      perguntas={instrumento.conteudo.perguntas}
      textoNota={instrumento.conteudo.nota}
      desta={desta}
      anteriores={checkins.filter((c) => c !== desta)}
    />
  );
}
