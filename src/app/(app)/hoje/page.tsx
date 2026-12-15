import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CartaoDia } from "@/components/cartao-dia";
import { getUsuarioAtual } from "@/lib/auth";
import { getEstadoJornada } from "@/lib/jornada";
import { PILARES_PRATICA } from "@/lib/metodo-conteudo";
import { getJornada, getResumoHoje, listarCheckinsParaResponder, type JornadaAtual } from "@/lib/rotina";

export const metadata = { title: "Hoje" };

/** A4 · Hoje: a semana da jornada, a etapa do método e os cartões do dia. */
export default function Hoje() {
  return (
    <main>
      <Suspense fallback={<h1 className="titulo-tela text-3xl">Hoje</h1>}>
        <Saudacao />
      </Suspense>
      <Suspense fallback={<div className="cartao mt-6 h-40" />}>
        <Conteudo />
      </Suspense>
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
 * Professor e admin não são levados ao fluxo, mas podem fazê-lo para testar.
 */
async function Conteudo() {
  const usuario = await getUsuarioAtual();
  const academiaId = usuario.academia?.id ?? null;
  const estado = await getEstadoJornada(usuario.id, academiaId);
  const destino = !estado.boasVindasFeitas ? "/boas-vindas" : !estado.diagnosticoFeito ? "/diagnostico" : null;
  if (destino && usuario.papel === "aluno") redirect(destino);

  const equipe = usuario.papel !== "aluno";
  const [jornada, paraResponder] = await Promise.all([
    academiaId ? getJornada(usuario.id, academiaId) : null,
    equipe && academiaId ? listarCheckinsParaResponder(academiaId, usuario.id) : null,
  ]);
  const bloqueioTreino = Boolean(estado.saude?.risco && !estado.saude.liberado);

  return (
    <>
      {paraResponder && (
        <Link href="/turmas#checkins" className="cartao mt-6 flex items-center justify-between gap-3">
          <span className="flex flex-col gap-1">
            <span className="font-titulo text-xl font-bold">Check-ins para responder</span>
            <span className="text-sm text-neutral-300">
              {paraResponder.length === 0
                ? "Nenhum check-in semanal esperando por você."
                : `${paraResponder.length} ${paraResponder.length === 1 ? "aluno espera" : "alunos esperam"} a sua resposta.`}
            </span>
          </span>
          <span className="font-titulo text-3xl font-bold text-dourado">{paraResponder.length}</span>
        </Link>
      )}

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

      {!destino && jornada && <CartoesDoDia jornada={jornada} bloqueioTreino={bloqueioTreino} />}
    </>
  );
}

async function CartoesDoDia({ jornada, bloqueioTreino }: { jornada: JornadaAtual; bloqueioTreino: boolean }) {
  const resumo = await getResumoHoje(jornada);
  const { metodo, semana, etapa } = jornada;
  const pratica = resumo.praticaSugerida;

  return (
    <>
      <section className="mt-2" aria-label="Sua jornada">
        <p className="text-neutral-300">
          {metodo ? (
            <>
              Semana {semana} de {metodo.duracaoSemanas}
              {etapa ? (
                <>
                  {" · "}
                  <span className="font-semibold text-dourado">{etapa.nome}</span>
                </>
              ) : null}
            </>
          ) : (
            "Acompanhamento com o seu professor"
          )}
        </p>
        {metodo && (
          <div className="mt-3 flex gap-1" aria-hidden>
            {Array.from({ length: metodo.duracaoSemanas }, (_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded ${i < semana ? "bg-dourado" : "bg-grafite"}`} />
            ))}
          </div>
        )}
        {etapa?.descricao && <p className="mt-3 text-sm text-neutral-400">{etapa.descricao}</p>}
      </section>

      {bloqueioTreino && (
        <div className="cartao mt-6 border-l-4 border-emocoes">
          <p>
            Seus treinos aguardam a liberação do seu professor, depois da avaliação médica. As práticas dos outros
            pilares seguem normalmente.
          </p>
        </div>
      )}

      <h2 className="mt-8 font-titulo text-lg font-semibold tracking-wide uppercase">Para hoje</h2>
      <ul className="mt-3 flex flex-col gap-3">
        <CartaoDia
          titulo="Treino do dia"
          detalhe={bloqueioTreino ? "Aguardando a liberação do seu professor." : "O treino com vídeo chega na próxima versão do app."}
          feito={null}
          cor="bg-corpo"
        />
        {metodo && (
          <CartaoDia
            href="/diario/hoje"
            titulo="Diário"
            detalhe={
              resumo.diarioHoje
                ? `Preenchido. ${resumo.diasSeguidos} ${resumo.diasSeguidos === 1 ? "dia" : "dias"} seguidos.`
                : resumo.diasSeguidos > 0
                  ? `${resumo.diasSeguidos} ${resumo.diasSeguidos === 1 ? "dia seguido" : "dias seguidos"}. Mantenha o ritmo hoje.`
                  : "Sete perguntas, poucos minutos."
            }
            feito={resumo.diarioHoje}
          />
        )}
        {metodo && (
          <CartaoDia
            href="/checkin"
            titulo="Check-in rápido"
            detalhe={
              resumo.checkinsRapidosHoje > 0
                ? `${resumo.checkinsRapidosHoje} hoje. Faça de 2 a 3 vezes por dia, se quiser.`
                : "Corpo, mente e emoções em menos de um minuto."
            }
            feito={resumo.checkinsRapidosHoje > 0}
            rotuloEstado={resumo.checkinsRapidosHoje > 0 ? `${resumo.checkinsRapidosHoje}x` : "Opcional"}
            cor="bg-mente"
          />
        )}
        {metodo && (
          <CartaoDia
            href={pratica && resumo.praticasHoje === 0 ? `/praticas/${pratica.id}` : "/praticas"}
            titulo={pratica && resumo.praticasHoje === 0 ? pratica.titulo : "Práticas"}
            detalhe={
              resumo.praticasHoje > 0
                ? `${resumo.praticasHoje} ${resumo.praticasHoje === 1 ? "feita" : "feitas"} hoje.${pratica ? ` Que tal ${pratica.titulo}?` : ""}`
                : pratica
                  ? `Prática de ${PILARES_PRATICA[pratica.pilar].nome}${pratica.duracaoMin ? ` · ${pratica.duracaoMin} min` : ""}`
                  : "Veja as práticas dos quatro pilares."
            }
            feito={resumo.praticasHoje > 0}
            cor={pratica && resumo.praticasHoje === 0 ? PILARES_PRATICA[pratica.pilar].classe : "bg-proposito"}
          />
        )}
        {metodo && (
          <CartaoDia
            href="/checkin-semanal"
            titulo="Check-in semanal"
            detalhe={
              resumo.checkinSemanal.respondido
                ? "Seu professor respondeu. Toque para ler."
                : resumo.checkinSemanal.enviado
                  ? "Enviado. Seu professor vai responder por aqui."
                  : `Conte ao seu professor como foi a semana ${semana}.`
            }
            feito={resumo.checkinSemanal.enviado}
            rotuloEstado={resumo.checkinSemanal.respondido ? "Respondido" : undefined}
            cor="bg-cinza"
          />
        )}
      </ul>

      {metodo && (
        <Link href="/praticas" className="botao-secundario mt-6 w-full">
          Ver todas as práticas
        </Link>
      )}
    </>
  );
}
