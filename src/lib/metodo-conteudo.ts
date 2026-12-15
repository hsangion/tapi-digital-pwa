/**
 * Formato do conteúdo de um método (etapas, instrumentos e práticas), que fica no banco
 * (metodo_etapa, metodo_instrumento, pratica) e é editado pelo app na tela Método.
 * Sem "server-only": usado também pelos formulários.
 */

export type ChavePilarPratica = "corpo" | "mente" | "emocoes" | "proposito";

/** Os quatro pilares do T.A.P.I. Não confundir com as etapas do Protocolo 4D. */
export const PILARES_PRATICA: Record<ChavePilarPratica, { nome: string; cor: string; classe: string }> = {
  corpo: { nome: "Corpo", cor: "var(--color-corpo)", classe: "bg-corpo" },
  mente: { nome: "Mente", cor: "var(--color-mente)", classe: "bg-mente" },
  emocoes: { nome: "Emoções", cor: "var(--color-emocoes)", classe: "bg-emocoes" },
  proposito: { nome: "Propósito", cor: "var(--color-proposito)", classe: "bg-proposito" },
};

export function pilarValido(valor: unknown): valor is ChavePilarPratica {
  return typeof valor === "string" && valor in PILARES_PRATICA;
}

export type TipoInstrumento = "diario" | "checkin_rapido" | "checkin_semanal";

export const NOMES_INSTRUMENTO: Record<TipoInstrumento, string> = {
  diario: "Diário",
  checkin_rapido: "Check-in rápido",
  checkin_semanal: "Check-in semanal",
};

export type Pergunta = { chave: string; texto: string; pilar?: ChavePilarPratica };

export type ConteudoDiario = { perguntas: Pergunta[]; campo_livre: string };
export type ConteudoCheckinRapido = {
  escalas: { chave: "corpo" | "mente" | "emocoes"; texto: string }[];
  rotulos: string[]; // 5 rótulos, da nota 1 à 5
  pergunta_aberta: string;
};
export type ConteudoCheckinSemanal = { perguntas: Pergunta[]; nota: string };

export type Instrumento<C> = {
  id: string;
  tipo: TipoInstrumento;
  nome: string;
  introducao: string | null;
  conteudo: C;
  provisorio: boolean;
};

/** Resposta guardada com a pergunta, para o histórico continuar legível se o texto mudar. */
export type Resposta = { chave: string; pergunta: string; resposta: string };

export type Etapa = {
  id: string;
  ordem: number;
  nome: string;
  descricao: string | null;
  semanaInicio: number;
  semanaFim: number;
  provisorio: boolean;
};

export type Pratica = {
  id: string;
  pilar: ChavePilarPratica;
  titulo: string;
  resumo: string | null;
  conteudo: string;
  formato: "texto" | "audio" | "video";
  midiaUrl: string | null;
  duracaoMin: number | null;
  semanaLiberacao: number;
  ordem: number;
  ativa: boolean;
  provisorio: boolean;
};

/** Etapa da semana: a que cobre a semana; depois da última, continua na última. */
export function etapaDaSemana(etapas: Etapa[], semana: number): Etapa | null {
  if (etapas.length === 0) return null;
  const ordenadas = [...etapas].sort((a, b) => a.ordem - b.ordem);
  return (
    ordenadas.find((e) => semana >= e.semanaInicio && semana <= e.semanaFim) ??
    (semana > ordenadas[ordenadas.length - 1].semanaFim ? ordenadas[ordenadas.length - 1] : ordenadas[0])
  );
}

/** Dias seguidos de Diário, contando de hoje (ou de ontem, se hoje ainda não foi preenchido). */
export function diasSeguidos(dias: string[], hoje: string): number {
  const preenchidos = new Set(dias);
  const um = 24 * 60 * 60 * 1000;
  let cursor = new Date(`${hoje}T12:00:00Z`).getTime();
  if (!preenchidos.has(hoje)) cursor -= um;
  let total = 0;
  while (preenchidos.has(new Date(cursor).toISOString().slice(0, 10))) {
    total += 1;
    cursor -= um;
  }
  return total;
}

/** "15 de dezembro" / "segunda-feira, 15 de dezembro" para datas ISO (AAAA-MM-DD). */
export function formatarDia(dia: string, comSemana = false) {
  return new Date(`${dia}T12:00:00Z`).toLocaleDateString("pt-BR", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    ...(comSemana ? { weekday: "long" } : {}),
  });
}

/** Chave estável para uma pergunta nova, a partir do texto. */
export function chaveDoTexto(texto: string, usadas: Set<string>) {
  const base =
    texto
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 30) || "pergunta";
  let chave = base;
  for (let i = 2; usadas.has(chave); i++) chave = `${base}_${i}`;
  usadas.add(chave);
  return chave;
}

export const LIMITE_RESPOSTA = 2000;
