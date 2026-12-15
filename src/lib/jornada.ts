import "server-only";
import { createClient } from "@/lib/supabase/server";
import { VERSAO_TERMOS, type Faixa, type NotasRoda } from "@/lib/diagnostico";

export type Vitalidade = {
  id: number;
  notas: (number | null)[];
  subtotais: { fisico: number; emocional: number; mental: number; espiritual: number };
  total: number;
  faixa: Faixa;
  reflexaoDrena: string | null;
  reflexao3Dias: string | null;
  concluidaEm: string | null;
};

export type Roda = NotasRoda & { mesJornada: number; respondidaEm: string };

export type EstadoJornada = {
  aceitouTermos: boolean;
  saude: { risco: boolean; liberado: boolean } | null;
  vitalidade: Vitalidade | null; // a mais recente (rascunho ou concluída)
  rodas: Roda[];
  boasVindasFeitas: boolean;
  diagnosticoFeito: boolean;
};

/**
 * Lê, com as regras de acesso de quem está logado, onde o aluno está nas boas-vindas e no
 * diagnóstico desta academia (cada academia tem a sua jornada).
 */
export async function getEstadoJornada(alunoId: string, academiaId: string | null): Promise<EstadoJornada> {
  const supabase = await createClient();
  // Sem academia (pessoa sem papel em nenhuma), nada a mostrar.
  const academia = academiaId ?? "00000000-0000-0000-0000-000000000000";

  const [aceite, saude, vitalidade, rodas] = await Promise.all([
    supabase
      .from("aceite_termos")
      .select("id")
      .eq("aluno_id", alunoId)
      .eq("academia_id", academia)
      .eq("versao", VERSAO_TERMOS)
      .maybeSingle(),
    supabase
      .from("questionario_saude")
      .select("risco, liberado_em")
      .eq("aluno_id", alunoId)
      .eq("academia_id", academia)
      .order("respondido_em", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("avaliacao_vitalidade")
      .select(
        "id, notas, subtotal_fisico, subtotal_emocional, subtotal_mental, subtotal_espiritual, total, faixa, reflexao_drena, reflexao_3_dias, concluida_em",
      )
      .eq("aluno_id", alunoId)
      .eq("academia_id", academia)
      .order("iniciada_em", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("roda_performance")
      .select("mes_jornada, corpo, mente, emocoes, proposito, respondida_em")
      .eq("aluno_id", alunoId)
      .eq("academia_id", academia)
      .order("mes_jornada"),
  ]);

  const v = vitalidade.data;
  const aceitouTermos = Boolean(aceite.data);
  const saudeDados = saude.data
    ? { risco: Boolean(saude.data.risco), liberado: Boolean(saude.data.liberado_em) }
    : null;
  const rodasDados: Roda[] = (rodas.data ?? []).map((r) => ({
    mesJornada: r.mes_jornada,
    corpo: r.corpo,
    mente: r.mente,
    emocoes: r.emocoes,
    proposito: r.proposito,
    respondidaEm: r.respondida_em,
  }));
  const vitalidadeDados: Vitalidade | null = v
    ? {
        id: v.id,
        notas: v.notas,
        subtotais: {
          fisico: v.subtotal_fisico,
          emocional: v.subtotal_emocional,
          mental: v.subtotal_mental,
          espiritual: v.subtotal_espiritual,
        },
        total: v.total,
        faixa: v.faixa as Faixa,
        reflexaoDrena: v.reflexao_drena,
        reflexao3Dias: v.reflexao_3_dias,
        concluidaEm: v.concluida_em,
      }
    : null;

  return {
    aceitouTermos,
    saude: saudeDados,
    vitalidade: vitalidadeDados,
    rodas: rodasDados,
    boasVindasFeitas: aceitouTermos && saudeDados !== null,
    diagnosticoFeito:
      Boolean(vitalidadeDados?.concluidaEm) && rodasDados.some((r) => r.mesJornada === 0),
  };
}
