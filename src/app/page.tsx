import Link from "next/link";
import { MarcaMSDigital } from "@/components/logo";

/** Tela de abertura: marca MS Digital (símbolo MS + "Digital") centralizada. */
export default function Abertura() {
  return (
    <main className="flex flex-1 flex-col items-center justify-between px-6 pt-[max(4rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div />
      <div className="flex flex-col items-center text-center">
        <MarcaMSDigital altura={88} comoTitulo />
        <p className="mt-5 font-titulo text-lg font-semibold tracking-wide text-neutral-200 uppercase">
          Movimento e Saúde Integrada
        </p>
        <p className="mt-1 text-base text-neutral-300">
          Corpo, mente, emoções e propósito
        </p>
        <p className="mt-8 max-w-xs text-lg leading-relaxed">
          Sua qualidade de vida e rotina de exercícios podem ser diferentes.
          E melhores!
        </p>
      </div>
      <Link href="/entrar" className="botao-primario w-full max-w-sm">
        Entrar
      </Link>
    </main>
  );
}
