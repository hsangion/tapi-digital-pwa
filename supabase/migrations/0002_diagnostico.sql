-- Incremento 3 · Boas-vindas e diagnóstico (A2, A3)
-- Aceite dos termos, questionário de saúde, Avaliação de Vitalidade e Roda da Performance.
--
-- Por enquanto os registros se ligam ao aluno (perfil). Quando a matrícula existir
-- (incremento da Hotmart/turmas), estas tabelas ganham a coluna matricula_id.

-- Quem é da equipe (treinador ou admin) lê os dados dos alunos.
-- A partir das turmas, o treinador passa a ver só os alunos da sua turma.
create function public.e_equipe()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.papel_atual() in ('treinador', 'admin'), false);
$$;

-- ─────────────────────────────────────────────────────────────
-- Aceite dos termos de uso e do consentimento para dados de saúde e emocionais (LGPD).
-- Guarda cada aceite com a versão do texto, para ter histórico.
create table public.aceite_termos (
  id bigint generated always as identity primary key,
  aluno_id uuid not null default auth.uid() references public.perfil (id) on delete cascade,
  versao text not null,
  aceita_termos boolean not null check (aceita_termos),
  consente_dados_saude boolean not null check (consente_dados_saude),
  aceito_em timestamptz not null default now(),
  unique (aluno_id, versao)
);

comment on table public.aceite_termos is 'Aceite dos termos e consentimento LGPD para dados de saúde e emocionais.';

alter table public.aceite_termos enable row level security;

create policy "aluno registra o próprio aceite"
  on public.aceite_termos for insert to authenticated
  with check (aluno_id = (select auth.uid()));

create policy "aluno lê o próprio aceite, equipe lê todos"
  on public.aceite_termos for select to authenticated
  using (aluno_id = (select auth.uid()) or public.e_equipe());

-- ─────────────────────────────────────────────────────────────
-- Questionário de saúde (prontidão para atividade física, PAR-Q).
-- Uma resposta "sim" marca risco: o treino fica bloqueado até a equipe liberar.
create table public.questionario_saude (
  id bigint generated always as identity primary key,
  aluno_id uuid not null default auth.uid() references public.perfil (id) on delete cascade,
  respostas boolean[] not null check (array_length(respostas, 1) = 7 and array_position(respostas, null) is null),
  risco boolean generated always as (true = any (respostas)) stored,
  observacao text check (char_length(observacao) <= 1000),
  respondido_em timestamptz not null default now(),
  liberado_por uuid references public.perfil (id),
  liberado_em timestamptz
);

comment on table public.questionario_saude is 'PAR-Q do aluno. risco = alguma resposta sim.';

create index questionario_saude_aluno on public.questionario_saude (aluno_id, respondido_em desc);

alter table public.questionario_saude enable row level security;

create policy "aluno responde o próprio questionário"
  on public.questionario_saude for insert to authenticated
  with check (aluno_id = (select auth.uid()) and liberado_por is null and liberado_em is null);

create policy "aluno lê o próprio questionário, equipe lê todos"
  on public.questionario_saude for select to authenticated
  using (aluno_id = (select auth.uid()) or public.e_equipe());

-- Só a equipe libera o treino de quem marcou risco.
create policy "equipe libera o treino"
  on public.questionario_saude for update to authenticated
  using (public.e_equipe())
  with check (public.e_equipe());

-- ─────────────────────────────────────────────────────────────
-- Avaliação de Vitalidade T.A.P.I. (e-book, cap. 3)
-- 20 notas de 0 a 10, na ordem do e-book: 1-5 física, 6-10 emocional,
-- 11-15 mental, 16-20 espiritual. Enquanto concluida_em é nulo, é um rascunho
-- (o aluno pode pausar e continuar depois).
-- Soma das 20 notas (respostas em branco contam 0 enquanto é rascunho).
create function public.soma_vitalidade(notas smallint[])
returns smallint
language sql
immutable
set search_path = ''
as $$
  select coalesce(sum(n), 0)::smallint from unnest(notas) as n;
$$;

-- Faixa do e-book a partir do total (0-80, 81-140, 141-180, 181-200).
create function public.faixa_vitalidade(total integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when total <= 80 then 'baixa'
    when total <= 140 then 'oscilante'
    when total <= 180 then 'boa'
    else 'elevada'
  end;
$$;

create table public.avaliacao_vitalidade (
  id bigint generated always as identity primary key,
  aluno_id uuid not null default auth.uid() references public.perfil (id) on delete cascade,
  notas smallint[] not null default array_fill(null::smallint, array[20])
    check (array_length(notas, 1) = 20 and 0 <= all (notas) and 10 >= all (notas)),
  subtotal_fisico smallint generated always as (
    coalesce(notas[1], 0) + coalesce(notas[2], 0) + coalesce(notas[3], 0) + coalesce(notas[4], 0) + coalesce(notas[5], 0)
  ) stored,
  subtotal_emocional smallint generated always as (
    coalesce(notas[6], 0) + coalesce(notas[7], 0) + coalesce(notas[8], 0) + coalesce(notas[9], 0) + coalesce(notas[10], 0)
  ) stored,
  subtotal_mental smallint generated always as (
    coalesce(notas[11], 0) + coalesce(notas[12], 0) + coalesce(notas[13], 0) + coalesce(notas[14], 0) + coalesce(notas[15], 0)
  ) stored,
  subtotal_espiritual smallint generated always as (
    coalesce(notas[16], 0) + coalesce(notas[17], 0) + coalesce(notas[18], 0) + coalesce(notas[19], 0) + coalesce(notas[20], 0)
  ) stored,
  total smallint generated always as (public.soma_vitalidade(notas)) stored,
  faixa text generated always as (public.faixa_vitalidade(public.soma_vitalidade(notas))) stored,
  reflexao_drena text check (char_length(reflexao_drena) <= 2000),
  reflexao_3_dias text check (char_length(reflexao_3_dias) <= 2000),
  iniciada_em timestamptz not null default now(),
  concluida_em timestamptz,
  -- Só conclui com as 20 notas preenchidas.
  check (concluida_em is null or array_position(notas, null) is null)
);

comment on table public.avaliacao_vitalidade is 'Avaliação de Vitalidade: 20 notas 0-10, subtotais por dimensão e total 0-200.';

-- Um rascunho aberto por aluno.
create unique index avaliacao_vitalidade_um_rascunho
  on public.avaliacao_vitalidade (aluno_id) where concluida_em is null;
create index avaliacao_vitalidade_aluno on public.avaliacao_vitalidade (aluno_id, iniciada_em desc);

alter table public.avaliacao_vitalidade enable row level security;

create policy "aluno inicia a própria avaliação"
  on public.avaliacao_vitalidade for insert to authenticated
  with check (aluno_id = (select auth.uid()));

-- O aluno só altera enquanto a avaliação está em andamento.
create policy "aluno continua a própria avaliação"
  on public.avaliacao_vitalidade for update to authenticated
  using (aluno_id = (select auth.uid()) and concluida_em is null)
  with check (aluno_id = (select auth.uid()));

create policy "aluno lê as próprias avaliações, equipe lê todas"
  on public.avaliacao_vitalidade for select to authenticated
  using (aluno_id = (select auth.uid()) or public.e_equipe());

-- ─────────────────────────────────────────────────────────────
-- Roda da Performance Integral (e-book, cap. 2.4): nota de 1 a 5 por pilar,
-- refeita a cada 30 dias. mes_jornada 0 = diagnóstico inicial; 1, 2, 3 = meses seguintes.
create table public.roda_performance (
  id bigint generated always as identity primary key,
  aluno_id uuid not null default auth.uid() references public.perfil (id) on delete cascade,
  mes_jornada smallint not null default 0 check (mes_jornada between 0 and 12),
  corpo smallint not null check (corpo between 1 and 5),
  mente smallint not null check (mente between 1 and 5),
  emocoes smallint not null check (emocoes between 1 and 5),
  proposito smallint not null check (proposito between 1 and 5),
  respondida_em timestamptz not null default now(),
  unique (aluno_id, mes_jornada)
);

comment on table public.roda_performance is 'Roda da Performance Integral: Corpo, Mente, Emoções e Propósito de 1 a 5.';

alter table public.roda_performance enable row level security;

create policy "aluno registra a própria roda"
  on public.roda_performance for insert to authenticated
  with check (aluno_id = (select auth.uid()));

create policy "aluno corrige a própria roda no mesmo dia"
  on public.roda_performance for update to authenticated
  using (aluno_id = (select auth.uid()) and respondida_em > now() - interval '1 day')
  with check (aluno_id = (select auth.uid()));

create policy "aluno lê as próprias rodas, equipe lê todas"
  on public.roda_performance for select to authenticated
  using (aluno_id = (select auth.uid()) or public.e_equipe());
