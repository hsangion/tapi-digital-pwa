"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_ACADEMIA, COOKIE_MODO, getUsuarioAtual, type Modo } from "@/lib/auth";

const UM_ANO = 60 * 60 * 24 * 365;
const OPCOES = { path: "/", maxAge: UM_ANO, sameSite: "lax", httpOnly: true, secure: true } as const;

/** Alterna entre Minha jornada (como aluno) e Meus alunos (como equipe). */
export async function trocarModo(modo: Modo) {
  if (modo !== "aluno" && modo !== "equipe") return;
  (await cookies()).set(COOKIE_MODO, modo, OPCOES);
  redirect(modo === "equipe" ? "/turmas" : "/hoje");
}

/** Escolhe a academia em uso, para quem tem papel em mais de uma. */
export async function trocarAcademia(academiaId: string) {
  const usuario = await getUsuarioAtual();
  if (!usuario.academias.some((a) => a.id === academiaId)) return;
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_ACADEMIA, academiaId, OPCOES);
  cookieStore.delete(COOKIE_MODO);
  redirect("/hoje");
}
