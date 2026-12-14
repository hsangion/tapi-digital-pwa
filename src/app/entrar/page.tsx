import type { Metadata } from "next";
import { Suspense } from "react";
import { MarcaMSDigital } from "@/components/logo";
import { FormularioAcesso } from "./formulario-acesso";

export const metadata: Metadata = { title: "Entrar" };

/** A1 · Acesso: login sem senha, por link ou código enviado ao e-mail. */
export default function Entrar() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-12">
      <div className="mb-8 flex flex-col items-center text-center">
        <MarcaMSDigital altura={56} />
        <h1 className="titulo-tela mt-6 text-3xl">Entrar</h1>
        <p className="mt-2 text-neutral-300">
          Use o e-mail da sua compra ou o que você passou ao seu professor. Você não precisa criar senha.
        </p>
      </div>
      <Suspense fallback={<div className="h-40" />}>
        <FormularioAcesso />
      </Suspense>
    </main>
  );
}
