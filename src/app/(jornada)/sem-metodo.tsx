import Link from "next/link";

export function SemMetodo({ titulo }: { titulo: string }) {
  return (
    <main>
      <h1 className="titulo-tela text-3xl">{titulo}</h1>
      <p className="mt-4 text-neutral-700">
        Esta parte faz parte de um método, e sua turma ainda não tem método definido. Fale com o seu professor.
      </p>
      <Link href="/hoje" className="botao-primario mt-8 w-full">
        Voltar para Hoje
      </Link>
    </main>
  );
}
