/** Rótulos de turmas e matrículas, usados no servidor e no navegador. */

export type Modalidade = "virtual" | "presencial" | "hibrido";
export type StatusMatricula = "ativa" | "pausada" | "encerrada";

export const MODALIDADES: Record<Modalidade, string> = {
  virtual: "Virtual",
  presencial: "Presencial",
  hibrido: "Híbrido",
};

export const STATUS_MATRICULA: Record<StatusMatricula, string> = {
  ativa: "Ativa",
  pausada: "Pausada",
  encerrada: "Encerrada",
};
