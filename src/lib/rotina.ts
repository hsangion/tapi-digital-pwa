import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  diasSeguidos,
  etapaDaSemana,
  type ConteudoCheckinRapido,
  type ConteudoCheckinSemanal,
  type ConteudoDiario,
  type Etapa,
  type Instrumento,
  type Pratica,
  type Resposta,
  type TipoInstrumento,
} from "@/lib/metodo-conteudo";

export type JornadaAtual = {
  academiaId: string;
  alunoId: string;
  matriculaId: string | null;
  metodo: { id: string; nome: string; duracaoSemanas: number } | null;
  inicio: string;
  hoje: string;
  semana: number;
  etapa: Etapa | null;
  etapas: Etapa[];
};

type LinhaEtapa = {
  id: string;
  ordem: number;
  nome: string;
  descricao: string | null;
  semana_inicio: number;
  semana_fim: number;
  provisorio: boolean;
};

export function etapaDaLinha(e: LinhaEtapa): Etapa {
  return {
    id: e.id,
    ordem: e.ordem,
    nome: e.nome,
    descricao: e.descricao,
    semanaInicio: e.semana_inicio,
    semanaFim: e.semana_fim,
    provisorio: e.provisorio,
  };
}

type LinhaPratica = {
  id: string;
  pilar: Pratica["pilar"];
  titulo: string;
  resumo: string | null;
  conteudo: string;
  formato: Pratica["formato"];
  midia_url: string | null;
  duracao_min: number | null;
  semana_liberacao: number;
  ordem: number;
  ativa: boolean;
  provisorio: boolean;
};

export const COLUNAS_PRATICA =
  "id, pilar, titulo, resumo, conteudo, formato, midia_url, duracao_min, semana_liberacao, ordem, ativa, provisorio";

export function praticaDaLinha(p: LinhaPratica): Pratica {
  return {
    id: p.id,
    pilar: p.pilar,
    titulo: p.titulo,
    resumo: p.resumo,
    conteudo: p.conteudo,
    formato: p.formato,
    midiaUrl: p.midia_url,
    duracaoMin: p.duracao_min,
    semanaLiberacao: p.semana_liberacao,
    ordem: p.ordem,
    ativa: p.ativa,
    provisorio: p.provisorio,
  };
}

/** Semana da jornada, método e etapa de um aluno (o próprio, ou um aluno do professor). */
export async function getJornada(alunoId: string, academiaId: string): Promise<JornadaAtual | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .rpc("jornada_do_aluno", { aluno: alunoId, academia_alvo: academiaId })
    .maybeSingle<{ matricula_id: string | null; metodo_id: string | null; inicio: string; hoje: string; semana: number }>();
  if (!data) return null;

  let metodo: JornadaAtual["metodo"] = null;
  let etapas: Etapa[] = [];
  if (data.metodo_id) {
    const [m, e] = await Promise.all([
      supabase.from("metodo").select("id, nome, duracao_semanas").eq("id", data.metodo_id).maybeSingle(),
      supabase
        .from("metodo_etapa")
        .select("id, ordem, nome, descricao, semana_inicio, semana_fim, provisorio")
        .eq("metodo_id", data.metodo_id)
        .order("ordem"),
    ]);
    if (m.data) metodo = { id: m.data.id, nome: m.data.nome, duracaoSemanas: m.data.duracao_semanas };
    etapas = (e.data ?? []).map(etapaDaLinha);
  }

  return {
    academiaId,
    alunoId,
    matriculaId: data.matricula_id,
    metodo,
    inicio: data.inicio,
    hoje: data.hoje,
    semana: data.semana,
    etapa: etapaDaSemana(etapas, data.semana),
    etapas,
  };
}

/** Instrumento do método (Diário, check-in rápido ou semanal). */
export async function getInstrumento<C>(metodoId: string, tipo: TipoInstrumento): Promise<Instrumento<C> | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("metodo_instrumento")
    .select("id, tipo, nome, introducao, conteudo, provisorio")
    .eq("metodo_id", metodoId)
    .eq("tipo", tipo)
    .maybeSingle();
  return data ? ({ ...data, conteudo: data.conteudo as C } as Instrumento<C>) : null;
}

export const getDiarioInstrumento = (metodoId: string) => getInstrumento<ConteudoDiario>(metodoId, "diario");
export const getCheckinRapidoInstrumento = (metodoId: string) =>
  getInstrumento<ConteudoCheckinRapido>(metodoId, "checkin_rapido");
export const getCheckinSemanalInstrumento = (metodoId: string) =>
  getInstrumento<ConteudoCheckinSemanal>(metodoId, "checkin_semanal");

export type RegistroDiario = {
  id: number;
  dia: string;
  respostas: Resposta[];
  anotacoes: string | null;
};

/** Diários do aluno, do mais recente ao mais antigo. */
export async function listarDiarios(alunoId: string, academiaId: string, limite = 120): Promise<RegistroDiario[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("diario")
    .select("id, dia, respostas, anotacoes")
    .eq("aluno_id", alunoId)
    .eq("academia_id", academiaId)
    .order("dia", { ascending: false })
    .limit(limite);
  return (data ?? []).map((d) => ({ ...d, respostas: (d.respostas ?? []) as Resposta[] }));
}

export type CheckinSemanal = {
  id: number;
  semana: number;
  respostas: Resposta[];
  nota: number;
  enviadoEm: string;
  resposta: string | null;
  respondidoEm: string | null;
  respondidoPor: string | null;
};

export async function listarCheckinsSemanais(alunoId: string, academiaId: string): Promise<CheckinSemanal[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("checkin_semanal")
    .select("id, semana, respostas, nota, enviado_em, resposta, respondido_em, professor:perfil!respondido_por(nome)")
    .eq("aluno_id", alunoId)
    .eq("academia_id", academiaId)
    .order("enviado_em", { ascending: false })
    .limit(30);
  return (data ?? []).map((c) => {
    const prof = Array.isArray(c.professor) ? c.professor[0] : c.professor;
    return {
      id: c.id,
      semana: c.semana,
      respostas: (c.respostas ?? []) as Resposta[],
      nota: c.nota,
      enviadoEm: c.enviado_em,
      resposta: c.resposta,
      respondidoEm: c.respondido_em,
      respondidoPor: prof?.nome ?? null,
    };
  });
}

/** Práticas ativas do método, na ordem da jornada. */
export async function listarPraticas(metodoId: string, incluirArquivadas = false): Promise<Pratica[]> {
  const supabase = await createClient();
  let consulta = supabase.from("pratica").select(COLUNAS_PRATICA).eq("metodo_id", metodoId);
  if (!incluirArquivadas) consulta = consulta.eq("ativa", true);
  const { data } = await consulta.order("semana_liberacao").order("ordem");
  return (data ?? []).map(praticaDaLinha);
}

export type PraticaFeita = { id: number; praticaId: string; dia: string; reflexao: string | null };

export async function listarPraticasFeitas(alunoId: string, academiaId: string): Promise<PraticaFeita[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("pratica_feita")
    .select("id, pratica_id, dia, reflexao")
    .eq("aluno_id", alunoId)
    .eq("academia_id", academiaId)
    .order("feita_em", { ascending: false })
    .limit(500);
  return (data ?? []).map((p) => ({ id: p.id, praticaId: p.pratica_id, dia: p.dia, reflexao: p.reflexao }));
}

export type ResumoHoje = {
  diarioHoje: boolean;
  diasSeguidos: number;
  checkinsRapidosHoje: number;
  checkinSemanal: { enviado: boolean; respondido: boolean; respostaNaoLida: boolean };
  praticaSugerida: Pratica | null;
  praticasHoje: number;
};

/** Cartões da tela Hoje: o que já foi feito hoje e nesta semana. */
export async function getResumoHoje(jornada: JornadaAtual): Promise<ResumoHoje> {
  const supabase = await createClient();
  const { alunoId, academiaId, hoje } = jornada;
  const [diarios, rapidos, semanais, praticas, feitas] = await Promise.all([
    supabase
      .from("diario")
      .select("dia")
      .eq("aluno_id", alunoId)
      .eq("academia_id", academiaId)
      .order("dia", { ascending: false })
      .limit(400),
    supabase
      .from("checkin_rapido")
      .select("id", { count: "exact", head: true })
      .eq("aluno_id", alunoId)
      .eq("academia_id", academiaId)
      .eq("dia", hoje),
    supabase
      .from("checkin_semanal")
      .select("semana, respondido_em")
      .eq("aluno_id", alunoId)
      .eq("academia_id", academiaId)
      .order("enviado_em", { ascending: false })
      .limit(2),
    jornada.metodo ? listarPraticas(jornada.metodo.id) : Promise.resolve([]),
    listarPraticasFeitas(alunoId, academiaId),
  ]);

  const dias = (diarios.data ?? []).map((d) => d.dia as string);
  const desta = (semanais.data ?? []).find((c) => c.semana === jornada.semana);
  const anterior = (semanais.data ?? []).find((c) => c.semana === jornada.semana - 1);

  // Sugestão: a prática liberada que o aluno fez menos vezes (empate: a mais recente liberada).
  const vezes = new Map<string, number>();
  for (const f of feitas) vezes.set(f.praticaId, (vezes.get(f.praticaId) ?? 0) + 1);
  const feitasHoje = new Set(feitas.filter((f) => f.dia === hoje).map((f) => f.praticaId));
  const liberadas = praticas.filter((p) => p.semanaLiberacao <= jornada.semana && !feitasHoje.has(p.id));
  const praticaSugerida =
    [...liberadas].sort(
      (a, b) => (vezes.get(a.id) ?? 0) - (vezes.get(b.id) ?? 0) || b.semanaLiberacao - a.semanaLiberacao || a.ordem - b.ordem,
    )[0] ?? null;

  return {
    diarioHoje: dias.includes(hoje),
    diasSeguidos: diasSeguidos(dias, hoje),
    checkinsRapidosHoje: rapidos.count ?? 0,
    checkinSemanal: {
      enviado: Boolean(desta),
      respondido: Boolean(desta?.respondido_em),
      respostaNaoLida: Boolean(!desta && anterior?.respondido_em),
    },
    praticaSugerida,
    praticasHoje: feitasHoje.size,
  };
}

export type CheckinParaResponder = {
  id: number;
  alunoId: string;
  alunoNome: string;
  semana: number;
  nota: number;
  respostas: Resposta[];
  enviadoEm: string;
};

/**
 * Check-ins semanais ainda sem resposta, dos alunos que a pessoa acompanha (as regras do banco
 * mostram ao professor só os alunos dele; ao admin, todos da academia). Os da própria pessoa ficam de fora.
 */
export async function listarCheckinsParaResponder(academiaId: string, equipeId: string): Promise<CheckinParaResponder[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("checkin_semanal")
    .select("id, aluno_id, semana, nota, respostas, enviado_em, aluno:perfil!aluno_id(nome, email)")
    .eq("academia_id", academiaId)
    .is("respondido_em", null)
    .neq("aluno_id", equipeId)
    .order("enviado_em")
    .limit(100);
  return (data ?? []).map((c) => {
    const aluno = Array.isArray(c.aluno) ? c.aluno[0] : c.aluno;
    return {
      id: c.id,
      alunoId: c.aluno_id,
      alunoNome: aluno?.nome ?? aluno?.email ?? "Aluno",
      semana: c.semana,
      nota: c.nota,
      respostas: (c.respostas ?? []) as Resposta[],
      enviadoEm: c.enviado_em,
    };
  });
}
