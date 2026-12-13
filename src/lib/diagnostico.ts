/**
 * Conteúdo das boas-vindas e do diagnóstico (A2, A3).
 * Os textos da Avaliação de Vitalidade, das faixas e da Roda da Performance são
 * os do e-book Método T.A.P.I. TRAINER (Michel Sangion), sem alteração.
 */

/** Versão do texto de termos e consentimento. Mude quando o texto mudar: o aluno aceita de novo. */
export const VERSAO_TERMOS = "2026-12-rascunho-2";

export const PILARES = [
  {
    chave: "corpo",
    nome: "Corpo",
    tema: "Vitalidade",
    cor: "var(--color-corpo)",
    texto:
      "O corpo é a base fisiológica da performance. Quando está em desequilíbrio, os demais pilares sofrem.",
  },
  {
    chave: "mente",
    nome: "Mente",
    tema: "Clareza",
    cor: "var(--color-mente)",
    texto:
      "A mente organiza a realidade e planeja o futuro. Uma mente confusa gera estresse e bloqueios.",
  },
  {
    chave: "emocoes",
    nome: "Emoções",
    tema: "Equilíbrio Emocional",
    cor: "var(--color-emocoes)",
    texto:
      "As emoções são a ponte entre o sentir e o agir. Emoções não acolhidas causam sabotagem.",
  },
  {
    chave: "proposito",
    nome: "Propósito",
    tema: "Sentido",
    cor: "var(--color-proposito)",
    texto:
      "O propósito é o norte existencial. Sem ele, a performance vira peso. Com ele, vira expressão.",
  },
] as const;

export type ChavePilar = (typeof PILARES)[number]["chave"];

// ── Questionário de saúde (PAR-Q) ────────────────────────────────────────────

export const PERGUNTAS_SAUDE = [
  "Algum médico já disse que você possui algum problema de coração e que só deveria realizar atividade física supervisionada por profissionais de saúde?",
  "Você sente dores no peito quando pratica atividade física?",
  "No último mês, você sentiu dores no peito quando praticou atividade física?",
  "Você apresenta desequilíbrio devido à tontura e/ou perda de consciência?",
  "Você possui algum problema ósseo ou articular que poderia ser piorado pela atividade física?",
  "Você toma atualmente algum medicamento para pressão arterial e/ou problema de coração?",
  "Sabe de alguma outra razão pela qual você não deve praticar atividade física?",
] as const;

// ── Avaliação de Vitalidade T.A.P.I. (e-book, cap. 3) ────────────────────────

export const VITALIDADE_CHAMADA = "Você vive com energia ou apenas se arrasta?";
export const VITALIDADE_OBJETIVO =
  "Avaliar o nível de vitalidade integral para promover autoconsciência e definir estratégias de reequilíbrio e performance.";
export const VITALIDADE_INSTRUCOES =
  'Leia cada afirmação e dê uma nota de 0 a 10, sendo 0 = "Não é verdade para mim" e 10 = "É totalmente verdade para mim".';

export const DIMENSOES = [
  {
    chave: "fisico",
    nome: "Dimensão Física",
    subtitulo: "Energia Corporal",
    rotuloSubtotal: "Físico",
    cor: "var(--color-corpo)",
    afirmacoes: [
      "Sinto disposição ao acordar pela manhã.",
      "Tenho uma alimentação que me energiza, não que me drena.",
      "Faço atividade física regular (mínimo 3x por semana).",
      "Meu sono é reparador e suficiente.",
      "Sinto meu corpo livre de dores e tensões limitantes.",
    ],
  },
  {
    chave: "emocional",
    nome: "Dimensão Emocional",
    subtitulo: "Energia Emocional",
    rotuloSubtotal: "Emocional",
    cor: "var(--color-emocoes)",
    afirmacoes: [
      "Reconheço e acolho minhas emoções sem me julgar.",
      "Consigo lidar com frustrações sem perder o equilíbrio.",
      "Tenho relações saudáveis e nutritivas.",
      "Sinto entusiasmo com minha rotina.",
      "Sinto-me emocionalmente conectado comigo e com os outros.",
    ],
  },
  {
    chave: "mental",
    nome: "Dimensão Mental",
    subtitulo: "Energia Mental",
    rotuloSubtotal: "Mental",
    cor: "var(--color-mente)",
    afirmacoes: [
      "Tenho clareza de prioridades e foco no que importa.",
      "Meu diálogo interno é construtivo e não autocrítico demais.",
      "Tenho bons hábitos de produtividade e organização.",
      "Pratico pausas mentais ou meditação regularmente.",
      "Consigo tomar decisões com confiança.",
    ],
  },
  {
    chave: "espiritual",
    nome: "Dimensão Espiritual",
    subtitulo: "Energia de Propósito",
    rotuloSubtotal: "Espiritual",
    cor: "var(--color-proposito)",
    afirmacoes: [
      "Sinto que minha vida tem direção e significado.",
      "Estou alinhado com meus valores nas minhas ações diárias.",
      "Tenho momentos de conexão com algo maior (natureza, fé, silêncio).",
      "Tenho clareza de meu propósito de vida ou missão pessoal.",
      "Sinto que contribuo para algo além de mim.",
    ],
  },
] as const;

export type Faixa = "baixa" | "oscilante" | "boa" | "elevada";

export const FAIXAS: Record<Faixa, { intervalo: string; nome: string; texto: string }> = {
  baixa: {
    intervalo: "0 a 80",
    nome: "Baixa Vitalidade",
    texto:
      "Alerta vermelho — corpo e mente pedem socorro. Repensar estilo de vida com urgência.",
  },
  oscilante: {
    intervalo: "81 a 140",
    nome: "Vitalidade Oscilante",
    texto:
      "Energia parcial — há força, mas com desequilíbrios. Priorizar autorregulação e foco.",
  },
  boa: {
    intervalo: "141 a 180",
    nome: "Boa Vitalidade",
    texto: "Funcionando bem, mas com espaço para expansão e refinamento.",
  },
  elevada: {
    intervalo: "181 a 200",
    nome: "Vitalidade Elevada",
    texto: "Alta performance com consciência. Você está no fluxo! Mantenha os rituais!",
  },
};

export const VITALIDADE_AVISO =
  "A pontuação funciona como um indicador inicial, não como diagnóstico clínico ou medida definitiva da condição de alguém. Ela deve ser compreendida junto ao relato e ao contexto de vida.";

export const REFLEXOES = [
  "O que está drenando sua energia hoje?",
  "O que você pode começar a fazer nos próximos 3 dias para recuperar sua vitalidade?",
] as const;

export function faixaDoTotal(total: number): Faixa {
  if (total <= 80) return "baixa";
  if (total <= 140) return "oscilante";
  if (total <= 180) return "boa";
  return "elevada";
}

// ── Roda da Performance Integral (e-book, cap. 2.4) ──────────────────────────

export const RODA_ESCALA = [
  { nota: 1, texto: "Muito insatisfeito / Sem evolução." },
  { nota: 2, texto: "Iniciando / Baixa constância." },
  { nota: 3, texto: "Razoável / Em desenvolvimento." },
  { nota: 4, texto: "Bom / Com disciplina e clareza." },
  { nota: 5, texto: "Excelente / Autonomia e impacto." },
] as const;

export const RODA_OBSERVACAO =
  "A roda não deve ser interpretada como uma competição por notas elevadas. Seu valor está em revelar a percepção atual do participante e facilitar escolhas compatíveis com suas necessidades.";

export type NotasRoda = Record<ChavePilar, number>;
