import { Logo } from "@/components/logo";

export const metadata = { title: "Sem conexão" };

export default function Offline() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <Logo tamanho={72} />
      <h1 className="titulo-tela mt-6 text-2xl">Sem conexão</h1>
      <p className="mt-2 max-w-xs text-neutral-300">
        Esta tela ainda não foi aberta neste aparelho. Assim que a internet
        voltar, ela carrega normalmente.
      </p>
    </main>
  );
}
