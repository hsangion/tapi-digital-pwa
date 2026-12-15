import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUsuarioAtual } from "@/lib/auth";
import { getEstadoJornada } from "@/lib/jornada";

export const metadata = { title: "Hoje" };

const PILARES = [
  { nome: "Corpo", cor: "bg-corpo", texto: "Vitalidade" },
  { nome: "Mente", cor: "bg-mente", texto: "Clareza" },
  { nome: "Emoções", cor: "bg-emocoes", texto: "Equilíbrio emocional" },
  { nome: "Propósito", cor: "bg-proposito", texto: "Sentido" },
];

/** A4 · Hoje (versão da fundação). */
export default function Hoje() {
  return (
    <main>
      <Suspense fallback={<h1 className="titulo-tela text-3xl">Hoje</h1>}>
        <Saudacao />
      </Suspense>
      <p className="mt-2 text-neutral-300">
        Sua jornada de 90 dias pelo Protocolo 4D começa aqui.
      </p>

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">
        Os quatro pilares
      </h2>
      <ul className="mt-3 grid grid-cols-2 gap-3">
        {PILARES.map((p) => (
          <li key={p.nome} className="cartao flex flex-col gap-2">
            <span className={`h-1.5 w-10 rounded ${p.cor}`} aria-hidden />
            <span className="font-titulo text-xl font-bold">{p.nome}</span>
            <span className="text-sm text-neutral-300">{p.texto}</span>
          </li>
        ))}
      </ul>

      <Suspense>
        <Jornada />
      </Suspense>

      <div className="cartao mt-6">
        <p className="text-neutral-300">
          Em breve você verá aqui o treino do dia, o Diário e os check-ins.
        </p>
      </div>
    </main>
  );
}

async function Saudacao() {
  const usuario = await getUsuarioAtual();
  const nome = usuario.nome?.split(" ")[0];
  return <h1 className="titulo-tela text-3xl">{nome ? `Olá, ${nome}` : "Hoje"}</h1>;
}

/**
 * O aluno passa uma vez pelas boas-vindas e pelo diagnóstico antes do Hoje.
 * Treinador e admin não são levados ao fluxo, mas podem fazê-lo para testar.
 */
async function Jornada() {
  const usuario = await getUsuarioAtual();
  const estado = await getEstadoJornada(usuario.id, usuario.academia?.id ?? null);
  const destino = !estado.boasVindasFeitas ? "/boas-vindas" : !estado.diagnosticoFeito ? "/diagnostico" : null;

  if (destino && usuario.papel === "aluno") redirect(destino);

  return (
    <>
      {destino && (
        <div className="cartao mt-6">
          <p className="text-neutral-300">
            Você está como equipe. Para ver o que o aluno vê, faça as boas-vindas e o diagnóstico.
          </p>
          <Link href={destino} className="botao-secundario mt-4 w-full">
            {destino === "/boas-vindas" ? "Abrir as boas-vindas" : "Continuar o diagnóstico"}
          </Link>
        </div>
      )}
      {estado.saude?.risco && !estado.saude.liberado && (
        <div className="cartao mt-6 border-l-4 border-emocoes">
          <p>
            Seus treinos aguardam a liberação do seu professor, depois da avaliação médica. As práticas dos
            outros pilares seguem normalmente.
          </p>
        </div>
      )}
    </>
  );
}
