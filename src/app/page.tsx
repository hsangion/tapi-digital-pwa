import Link from "next/link";
import { Logo } from "@/components/logo";

/** Tela de abertura: logo centralizado com "Método T.A.P.I." abaixo. */
export default function Abertura() {
  return (
    <main className="flex flex-1 flex-col items-center justify-between px-6 pt-[max(4rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div />
      <div className="flex flex-col items-center text-center">
        <Logo tamanho={120} />
        <p className="mt-4 text-sm font-semibold tracking-[0.2em] text-branco uppercase">
          Movimento e Saúde Integrada
        </p>
        <h1 className="titulo-tela mt-8 text-4xl">Método T.A.P.I.</h1>
        <p className="mt-2 text-base text-neutral-300">
          Treinamento de Alta Performance Integral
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
