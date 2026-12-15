-- MS Digital · Incremento 4: jornada do método (Diário, check-ins e práticas).
-- Rodar depois da 0004.
--
-- 1. Fuso horário da academia e "hoje" de cada academia (o Diário vale até a meia-noite local).
-- 2. Conteúdo do método, editável pelo app: etapas (Protocolo 4D no T.A.P.I.), instrumentos
--    (perguntas do Diário, do check-in rápido e do check-in semanal) e práticas dos pilares.
--    Quem edita: dono da plataforma, admin da academia autora do método e editores convidados.
-- 3. Jornada do aluno: método, início e semana (função jornada_do_aluno).
-- 4. Registros do aluno: diario, checkin_rapido, checkin_semanal (com resposta do professor)
--    e pratica_feita. Todos com academia_id e matrícula, regras por pode_ver_aluno().
-- 5. Linha do tempo: cada registro novo vira um evento.
--
-- Textos marcados como provisórios (provisorio = true) aguardam a revisão do Michel.

-- ─────────────────────────────────────────────────────────────
-- 1. Fuso horário e "hoje" da academia.

alter table public.academia
  add column fuso_horario text not null default 'America/Sao_Paulo'
  check (fuso_horario ~ '^[A-Za-z_]+(/[A-Za-z_+-]+)*$');

create function public.hoje_na_academia(academia_alvo uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone coalesce(
    (select a.fuso_horario from public.academia a where a.id = academia_alvo),
    'America/Sao_Paulo'))::date;
$$;

-- ─────────────────────────────────────────────────────────────
-- 2. Conteúdo do método.

alter table public.metodo
  add column duracao_semanas smallint not null default 13 check (duracao_semanas between 1 and 104),
  -- Academia que cuida do conteúdo de um método do catálogo (a MS cuida do T.A.P.I.).
  add column academia_autora_id uuid references public.academia (id) on delete set null;

update public.metodo m
set academia_autora_id = a.id
from public.academia a
where m.slug = 'tapi' and m.academia_id is null and a.slug = 'ms';

-- Pessoas convidadas a editar o conteúdo de um método (ex.: o Michel no T.A.P.I.).
create table public.metodo_editor (
  metodo_id uuid not null references public.metodo (id) on delete cascade,
  perfil_id uuid not null references public.perfil (id) on delete cascade,
  criado_por uuid references public.perfil (id) on delete set null,
  criado_em timestamptz not null default now(),
  primary key (metodo_id, perfil_id)
);

comment on table public.metodo_editor is 'Quem pode editar o conteúdo de um método, além do admin da academia autora.';

-- A pessoa logada administra o método? (dono da plataforma, ou admin da academia dona/autora)
create function public.administra_metodo(metodo_alvo uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.e_dono_plataforma() or exists (
    select 1 from public.metodo m
    where m.id = metodo_alvo
      and coalesce(m.academia_id, m.academia_autora_id) is not null
      and public.e_admin(coalesce(m.academia_id, m.academia_autora_id))
  );
$$;

-- A pessoa logada pode editar etapas, perguntas e práticas do método?
create function public.pode_editar_metodo(metodo_alvo uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.administra_metodo(metodo_alvo) or exists (
    select 1 from public.metodo_editor e
    where e.metodo_id = metodo_alvo and e.perfil_id = (select auth.uid())
  );
$$;

-- Etapas do método, por faixa de semanas (no T.A.P.I., as 4 etapas do Protocolo 4D).
create table public.metodo_etapa (
  id uuid primary key default gen_random_uuid(),
  metodo_id uuid not null references public.metodo (id) on delete cascade,
  ordem smallint not null check (ordem between 1 and 20),
  nome text not null check (char_length(trim(nome)) between 2 and 40),
  descricao text check (char_length(descricao) <= 1000),
  semana_inicio smallint not null check (semana_inicio >= 1),
  semana_fim smallint not null,
  provisorio boolean not null default true,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfil (id) on delete set null,
  unique (metodo_id, ordem),
  check (semana_fim >= semana_inicio)
);

comment on table public.metodo_etapa is 'Etapas do método por semana da jornada (T.A.P.I.: Diagnóstico, Direção, Disciplina, Desenvolvimento).';

-- Instrumentos do dia a dia: textos das perguntas de cada registro.
-- diario: {"perguntas":[{"chave","texto","pilar"}], "campo_livre": "..."}
-- checkin_rapido: {"escalas":[{"chave":"corpo|mente|emocoes","texto"}], "rotulos":[5 textos], "pergunta_aberta": "..."}
-- checkin_semanal: {"perguntas":[{"chave","texto"}], "nota": "..."}
create table public.metodo_instrumento (
  id uuid primary key default gen_random_uuid(),
  metodo_id uuid not null references public.metodo (id) on delete cascade,
  tipo text not null check (tipo in ('diario', 'checkin_rapido', 'checkin_semanal')),
  nome text not null check (char_length(trim(nome)) between 2 and 60),
  introducao text check (char_length(introducao) <= 1000),
  conteudo jsonb not null check (jsonb_typeof(conteudo) = 'object' and length(conteudo::text) <= 20000),
  provisorio boolean not null default true,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfil (id) on delete set null,
  unique (metodo_id, tipo)
);

comment on table public.metodo_instrumento is 'Textos do Diário, do check-in rápido e do check-in semanal de cada método.';

-- Práticas dos pilares (Corpo, Mente, Emoções, Propósito).
create table public.pratica (
  id uuid primary key default gen_random_uuid(),
  metodo_id uuid not null references public.metodo (id) on delete cascade,
  pilar text not null check (pilar in ('corpo', 'mente', 'emocoes', 'proposito')),
  titulo text not null check (char_length(trim(titulo)) between 2 and 80),
  resumo text check (char_length(resumo) <= 300),
  conteudo text not null check (char_length(conteudo) between 1 and 8000),
  formato text not null default 'texto' check (formato in ('texto', 'audio', 'video')),
  midia_url text check (midia_url ~ '^https://'),
  duracao_min smallint check (duracao_min between 1 and 180),
  semana_liberacao smallint not null default 1 check (semana_liberacao between 1 and 104),
  ordem smallint not null default 0,
  ativa boolean not null default true,
  provisorio boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfil (id) on delete set null
);

comment on table public.pratica is 'Práticas curtas dos pilares, liberadas conforme a semana da jornada. Arquivar = ativa false.';

create index pratica_metodo on public.pratica (metodo_id, semana_liberacao, ordem);

create function public.marcar_autor_conteudo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := (select auth.uid());
  return new;
end;
$$;

create trigger metodo_etapa_autor before insert or update on public.metodo_etapa
  for each row execute function public.marcar_autor_conteudo();
create trigger metodo_instrumento_autor before insert or update on public.metodo_instrumento
  for each row execute function public.marcar_autor_conteudo();
create trigger pratica_autor before insert or update on public.pratica
  for each row execute function public.marcar_autor_conteudo();

alter table public.metodo_editor enable row level security;
alter table public.metodo_etapa enable row level security;
alter table public.metodo_instrumento enable row level security;
alter table public.pratica enable row level security;

create policy "editores leem a lista de editores"
  on public.metodo_editor for select to authenticated
  using (public.pode_editar_metodo(metodo_id));
create policy "quem administra o método convida editores"
  on public.metodo_editor for insert to authenticated
  with check (public.administra_metodo(metodo_id) and criado_por = (select auth.uid()));
create policy "quem administra o método remove editores"
  on public.metodo_editor for delete to authenticated
  using (public.administra_metodo(metodo_id));

-- Leitura: quem vê o método (catálogo ou da própria academia) vê o conteúdo dele.
create policy "quem vê o método vê as etapas"
  on public.metodo_etapa for select to authenticated
  using (exists (select 1 from public.metodo m where m.id = metodo_id));
create policy "editores mudam as etapas"
  on public.metodo_etapa for all to authenticated
  using (public.pode_editar_metodo(metodo_id))
  with check (public.pode_editar_metodo(metodo_id));

create policy "quem vê o método vê os instrumentos"
  on public.metodo_instrumento for select to authenticated
  using (exists (select 1 from public.metodo m where m.id = metodo_id));
create policy "editores mudam os instrumentos"
  on public.metodo_instrumento for update to authenticated
  using (public.pode_editar_metodo(metodo_id))
  with check (public.pode_editar_metodo(metodo_id));
create policy "editores criam instrumentos"
  on public.metodo_instrumento for insert to authenticated
  with check (public.pode_editar_metodo(metodo_id));

create policy "quem vê o método vê as práticas"
  on public.pratica for select to authenticated
  using (exists (select 1 from public.metodo m where m.id = metodo_id));
create policy "editores criam práticas"
  on public.pratica for insert to authenticated
  with check (public.pode_editar_metodo(metodo_id));
create policy "editores mudam práticas"
  on public.pratica for update to authenticated
  using (public.pode_editar_metodo(metodo_id))
  with check (public.pode_editar_metodo(metodo_id));

-- Práticas e instrumentos não se apagam (há registros ligados a eles): arquiva-se.
revoke delete, truncate on public.pratica, public.metodo_instrumento from anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 3. Jornada do aluno: método, início e semana.

-- Sem verificação de acesso: só para uso interno (gatilhos e a função pública abaixo).
create function public.calcular_jornada(aluno uuid, academia_alvo uuid)
returns table (matricula_id uuid, metodo_id uuid, inicio date, hoje date, semana integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  dia_hoje date := public.hoje_na_academia(academia_alvo);
  mat record;
begin
  select m.id, m.inicio, t.metodo_id into mat
  from public.matricula m
  join public.turma t on t.id = m.turma_id
  where m.aluno_id = aluno and m.academia_id = academia_alvo and m.status = 'ativa'
  limit 1;

  if found then
    matricula_id := mat.id;
    metodo_id := mat.metodo_id; -- turma sem método: nulo (só acompanhamento)
    inicio := mat.inicio;
  else
    -- Sem matrícula ativa (ex.: equipe testando como aluno): primeiro método liberado da academia,
    -- e a jornada conta do diagnóstico (ou dos termos, ou de hoje).
    matricula_id := null;
    select am.metodo_id into metodo_id
    from public.academia_metodo am join public.metodo me on me.id = am.metodo_id
    where am.academia_id = academia_alvo and am.ativo and me.ativo
    order by am.criado_em
    limit 1;
    inicio := coalesce(
      (select min((v.concluida_em at time zone 'America/Sao_Paulo')::date) from public.avaliacao_vitalidade v
        where v.aluno_id = aluno and v.academia_id = academia_alvo and v.concluida_em is not null),
      (select min((t.aceito_em at time zone 'America/Sao_Paulo')::date) from public.aceite_termos t
        where t.aluno_id = aluno and t.academia_id = academia_alvo),
      dia_hoje);
  end if;

  hoje := dia_hoje;
  semana := greatest(1, (dia_hoje - inicio) / 7 + 1);
  return next;
end;
$$;

revoke execute on function public.calcular_jornada(uuid, uuid) from public, anon, authenticated;

-- Para o app: a jornada de um aluno que a pessoa logada pode ver.
create function public.jornada_do_aluno(aluno uuid, academia_alvo uuid)
returns table (matricula_id uuid, metodo_id uuid, inicio date, hoje date, semana integer)
language sql
stable
security definer
set search_path = ''
as $$
  select j.* from public.calcular_jornada(aluno, academia_alvo) j
  where public.pode_ver_aluno(aluno, academia_alvo);
$$;

revoke execute on function public.jornada_do_aluno(uuid, uuid) from public, anon;
grant execute on function public.jornada_do_aluno(uuid, uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 4. Registros do aluno.

-- Respostas guardam a pergunta junto ([{"chave","pergunta","resposta"}]): se o texto mudar
-- depois, o histórico continua legível.

create table public.diario (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references public.perfil (id) on delete cascade,
  academia_id uuid not null references public.academia (id),
  matricula_id uuid references public.matricula (id) on delete set null,
  dia date not null,
  respostas jsonb not null default '[]' check (jsonb_typeof(respostas) = 'array' and length(respostas::text) <= 30000),
  anotacoes text check (char_length(anotacoes) <= 4000),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (aluno_id, academia_id, dia)
);

comment on table public.diario is 'Diário do aluno (A6): um por dia, editável até a meia-noite da academia. Só o aluno e a equipe dele leem.';

create table public.checkin_rapido (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references public.perfil (id) on delete cascade,
  academia_id uuid not null references public.academia (id),
  matricula_id uuid references public.matricula (id) on delete set null,
  dia date not null,
  corpo smallint not null check (corpo between 1 and 5),
  mente smallint not null check (mente between 1 and 5),
  emocoes smallint not null check (emocoes between 1 and 5),
  ajuste text check (char_length(ajuste) <= 500),
  feito_em timestamptz not null default now()
);

comment on table public.checkin_rapido is 'Check-in rápido (A7): corpo, mente e emoções de 1 a 5, de 2 a 3 vezes por dia, opcional.';

create index checkin_rapido_aluno on public.checkin_rapido (aluno_id, academia_id, dia);

create table public.checkin_semanal (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references public.perfil (id) on delete cascade,
  academia_id uuid not null references public.academia (id),
  matricula_id uuid references public.matricula (id) on delete set null,
  semana smallint not null check (semana >= 1),
  respostas jsonb not null default '[]' check (jsonb_typeof(respostas) = 'array' and length(respostas::text) <= 20000),
  nota smallint not null check (nota between 0 and 10),
  enviado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  resposta text check (char_length(resposta) <= 4000),
  respondido_por uuid references public.perfil (id) on delete set null,
  respondido_em timestamptz,
  unique nulls not distinct (aluno_id, academia_id, matricula_id, semana)
);

comment on table public.checkin_semanal is 'Check-in semanal (A10): respostas do aluno e resposta do professor.';

create index checkin_semanal_pendente on public.checkin_semanal (academia_id, enviado_em) where respondido_em is null;

create table public.pratica_feita (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references public.perfil (id) on delete cascade,
  academia_id uuid not null references public.academia (id),
  matricula_id uuid references public.matricula (id) on delete set null,
  pratica_id uuid not null references public.pratica (id),
  dia date not null,
  reflexao text check (char_length(reflexao) <= 2000),
  feita_em timestamptz not null default now(),
  unique (aluno_id, academia_id, pratica_id, dia)
);

comment on table public.pratica_feita is 'Prática marcada como feita pelo aluno (A8), com reflexão curta opcional.';

-- Academia e matrícula preenchidas como na Vitalidade (gatilho da 0004); academia fixa depois.
create trigger diario_1_academia before insert on public.diario
  for each row execute function public.ligar_matricula_ativa();
create trigger checkin_rapido_1_academia before insert on public.checkin_rapido
  for each row execute function public.ligar_matricula_ativa();
create trigger checkin_semanal_1_academia before insert on public.checkin_semanal
  for each row execute function public.ligar_matricula_ativa();
create trigger pratica_feita_1_academia before insert on public.pratica_feita
  for each row execute function public.ligar_matricula_ativa();

create trigger diario_academia_fixa before update of academia_id on public.diario
  for each row execute function public.impedir_troca_de_academia();
create trigger checkin_semanal_academia_fixa before update of academia_id on public.checkin_semanal
  for each row execute function public.impedir_troca_de_academia();
create trigger pratica_feita_academia_fixa before update of academia_id on public.pratica_feita
  for each row execute function public.impedir_troca_de_academia();

-- O dia é sempre o de hoje na academia (ninguém preenche dia passado ou futuro).
create function public.definir_dia_de_hoje()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.dia := public.hoje_na_academia(new.academia_id);
  return new;
end;
$$;

create trigger diario_2_dia before insert on public.diario
  for each row execute function public.definir_dia_de_hoje();
create trigger checkin_rapido_2_dia before insert on public.checkin_rapido
  for each row execute function public.definir_dia_de_hoje();
create trigger pratica_feita_2_dia before insert on public.pratica_feita
  for each row execute function public.definir_dia_de_hoje();

create trigger diario_atualizado_em before update on public.diario
  for each row execute function public.tocar_atualizado_em();

-- A semana do check-in semanal é a semana atual da jornada.
create function public.definir_semana_do_checkin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select j.semana into new.semana from public.calcular_jornada(new.aluno_id, new.academia_id) j;
  return new;
end;
$$;

create trigger checkin_semanal_2_semana before insert on public.checkin_semanal
  for each row execute function public.definir_semana_do_checkin();

-- A prática feita precisa ser do método que o aluno vê.
create function public.conferir_pratica_feita()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.pratica p
    join public.metodo m on m.id = p.metodo_id
    where p.id = new.pratica_id and p.ativa
      and (m.academia_id is null or m.academia_id = new.academia_id)
  ) then
    raise exception 'Prática indisponível.';
  end if;
  return new;
end;
$$;

create trigger pratica_feita_3_confere before insert on public.pratica_feita
  for each row execute function public.conferir_pratica_feita();

alter table public.diario enable row level security;
alter table public.checkin_rapido enable row level security;
alter table public.checkin_semanal enable row level security;
alter table public.pratica_feita enable row level security;

-- Diário.
create policy "aluno escreve o próprio diário"
  on public.diario for insert to authenticated
  with check (aluno_id = (select auth.uid()) and public.e_membro(academia_id));
create policy "aluno edita o diário de hoje"
  on public.diario for update to authenticated
  using (aluno_id = (select auth.uid()) and dia = public.hoje_na_academia(academia_id))
  with check (aluno_id = (select auth.uid()));
create policy "aluno lê o próprio diário, professor o dos seus alunos"
  on public.diario for select to authenticated
  using (public.pode_ver_aluno(aluno_id, academia_id));

revoke update, delete, truncate on public.diario from anon, authenticated;
grant update (respostas, anotacoes) on public.diario to authenticated;

-- Check-in rápido (só inclusão).
create policy "aluno registra o próprio check-in rápido"
  on public.checkin_rapido for insert to authenticated
  with check (aluno_id = (select auth.uid()) and public.e_membro(academia_id));
create policy "aluno lê os próprios check-ins rápidos, professor os dos seus alunos"
  on public.checkin_rapido for select to authenticated
  using (public.pode_ver_aluno(aluno_id, academia_id));

revoke update, delete, truncate on public.checkin_rapido from anon, authenticated;

-- Check-in semanal: o aluno envia e corrige enquanto não houver resposta; o professor
-- responde pela função responder_checkin_semanal.
create policy "aluno envia o próprio check-in semanal"
  on public.checkin_semanal for insert to authenticated
  with check (
    aluno_id = (select auth.uid()) and public.e_membro(academia_id)
    and resposta is null and respondido_por is null and respondido_em is null
  );
create policy "aluno corrige o check-in ainda sem resposta"
  on public.checkin_semanal for update to authenticated
  using (aluno_id = (select auth.uid()) and respondido_em is null)
  with check (aluno_id = (select auth.uid()));
create policy "aluno lê os próprios check-ins semanais, professor os dos seus alunos"
  on public.checkin_semanal for select to authenticated
  using (public.pode_ver_aluno(aluno_id, academia_id));

revoke update, delete, truncate on public.checkin_semanal from anon, authenticated;
grant update (respostas, nota) on public.checkin_semanal to authenticated;

create trigger checkin_semanal_atualizado_em before update on public.checkin_semanal
  for each row execute function public.tocar_atualizado_em();

create function public.responder_checkin_semanal(checkin bigint, texto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c record;
  eu uuid := (select auth.uid());
begin
  if texto is null or char_length(trim(texto)) = 0 or char_length(texto) > 4000 then
    raise exception 'Escreva uma resposta de até 4000 letras.' using errcode = '22023';
  end if;
  select * into c from public.checkin_semanal where id = checkin;
  if not found
    or c.aluno_id = eu
    or not public.e_equipe(c.academia_id)
    or not public.pode_ver_aluno(c.aluno_id, c.academia_id) then
    raise exception 'Você não acompanha este aluno.' using errcode = '42501';
  end if;
  if c.respondido_por is not null and c.respondido_por <> eu and not public.e_admin(c.academia_id) then
    raise exception 'Este check-in já foi respondido por outra pessoa.' using errcode = '42501';
  end if;
  update public.checkin_semanal
  set resposta = trim(texto), respondido_por = eu, respondido_em = now()
  where id = checkin;
end;
$$;

revoke execute on function public.responder_checkin_semanal(bigint, text) from public, anon;
grant execute on function public.responder_checkin_semanal(bigint, text) to authenticated;

-- Práticas feitas: o aluno marca e pode mudar a reflexão no mesmo dia.
create policy "aluno marca a própria prática"
  on public.pratica_feita for insert to authenticated
  with check (aluno_id = (select auth.uid()) and public.e_membro(academia_id));
create policy "aluno muda a reflexão no mesmo dia"
  on public.pratica_feita for update to authenticated
  using (aluno_id = (select auth.uid()) and dia = public.hoje_na_academia(academia_id))
  with check (aluno_id = (select auth.uid()));
create policy "aluno lê as próprias práticas, professor as dos seus alunos"
  on public.pratica_feita for select to authenticated
  using (public.pode_ver_aluno(aluno_id, academia_id));

revoke update, delete, truncate on public.pratica_feita from anon, authenticated;
grant update (reflexao) on public.pratica_feita to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 5. Linha do tempo. O conteúdo do Diário não é copiado para o evento: só o fato.

create function public.evento_diario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.registrar_evento(new.academia_id, new.aluno_id, new.matricula_id, 'diario_preenchido',
    jsonb_build_object('diario_id', new.id, 'dia', new.dia,
      'respondidas', (select count(*) from jsonb_array_elements(new.respostas) r
                      where coalesce(trim(r ->> 'resposta'), '') <> '')));
  return null;
end;
$$;

create trigger diario_evento after insert on public.diario
  for each row execute function public.evento_diario();

create function public.evento_checkin_rapido()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.registrar_evento(new.academia_id, new.aluno_id, new.matricula_id, 'checkin_rapido',
    jsonb_build_object('checkin_id', new.id, 'corpo', new.corpo, 'mente', new.mente, 'emocoes', new.emocoes));
  return null;
end;
$$;

create trigger checkin_rapido_evento after insert on public.checkin_rapido
  for each row execute function public.evento_checkin_rapido();

create function public.evento_checkin_semanal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.registrar_evento(new.academia_id, new.aluno_id, new.matricula_id, 'checkin_semanal_enviado',
      jsonb_build_object('checkin_id', new.id, 'semana', new.semana, 'nota', new.nota));
  elsif new.respondido_em is not null and old.respondido_em is null then
    perform public.registrar_evento(new.academia_id, new.aluno_id, new.matricula_id, 'checkin_semanal_respondido',
      jsonb_build_object('checkin_id', new.id, 'semana', new.semana));
  end if;
  return null;
end;
$$;

create trigger checkin_semanal_evento after insert or update of respondido_em on public.checkin_semanal
  for each row execute function public.evento_checkin_semanal();

create function public.evento_pratica_feita()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.registrar_evento(new.academia_id, new.aluno_id, new.matricula_id, 'pratica_concluida',
    (select jsonb_build_object('pratica_id', p.id, 'titulo', p.titulo, 'pilar', p.pilar)
     from public.pratica p where p.id = new.pratica_id));
  return null;
end;
$$;

create trigger pratica_feita_evento after insert on public.pratica_feita
  for each row execute function public.evento_pratica_feita();

-- ─────────────────────────────────────────────────────────────
-- 6. Conteúdo inicial do T.A.P.I.
-- Diário e ritual do check-in rápido: perguntas do e-book (Michel Sangion), sem alteração.
-- Etapas por semana, check-in semanal e práticas: PROVISÓRIOS, adaptados do e-book, aguardam o Michel.

insert into public.metodo_etapa (metodo_id, ordem, nome, descricao, semana_inicio, semana_fim)
select m.id, e.ordem, e.nome, e.descricao, e.ini, e.fim
from public.metodo m,
  (values
    (1, 'Diagnóstico', 'Entender de onde você parte: corpo, mente, emoções e propósito.', 1, 2),
    (2, 'Direção', 'Definir para onde ir: metas e pequenos compromissos alinhados aos seus valores.', 3, 4),
    (3, 'Disciplina', 'Construir constância: treino, Diário e check-ins, um dia de cada vez.', 5, 10),
    (4, 'Desenvolvimento', 'Consolidar o que mudou e ganhar autonomia para seguir.', 11, 13)
  ) as e(ordem, nome, descricao, ini, fim)
where m.slug = 'tapi' and m.academia_id is null;

insert into public.metodo_instrumento (metodo_id, tipo, nome, introducao, conteudo, provisorio)
select m.id, i.tipo, i.nome, i.introducao, i.conteudo::jsonb, i.provisorio
from public.metodo m,
  (values
    ('diario', 'Diário T.A.P.I.',
     'Use este diário diariamente para registrar seu estado interno, foco, hábitos e reflexões. Complete cada seção com sinceridade e consistência. Você é o autor da sua jornada.',
     $j${"perguntas": [
       {"chave": "sentimento", "texto": "Como estou me sentindo hoje?", "pilar": "emocoes"},
       {"chave": "foco", "texto": "Qual será meu foco principal do dia?", "pilar": "mente"},
       {"chave": "corpo", "texto": "Como cuidarei do meu corpo hoje?", "pilar": "corpo"},
       {"chave": "pensamento", "texto": "Qual pensamento quero fortalecer hoje?", "pilar": "mente"},
       {"chave": "proposito", "texto": "O que me conecta com meu propósito?", "pilar": "proposito"},
       {"chave": "gratidao", "texto": "O que estou sentindo gratidão hoje?", "pilar": "emocoes"},
       {"chave": "aprendizado", "texto": "O que aprendi ou observei em mim?", "pilar": "proposito"}
     ], "campo_livre": "Anotações / Observações"}$j$,
     false),
    ('checkin_rapido', 'Check-in rápido',
     'Quem lê o próprio sistema, lidera a própria evolução. Leva menos de um minuto.',
     $j${"escalas": [
       {"chave": "corpo", "texto": "Como está meu corpo?"},
       {"chave": "mente", "texto": "Como está minha mente?"},
       {"chave": "emocoes", "texto": "Como estou emocionalmente?"}
     ], "rotulos": ["Muito mal", "Mal", "Mais ou menos", "Bem", "Muito bem"],
     "pergunta_aberta": "Qual ajuste preciso agora?"}$j$,
     true),
    ('checkin_semanal', 'Check-in semanal',
     'Uma vez por semana, conte ao seu professor como foi. Ele lê e responde aqui mesmo.',
     $j${"perguntas": [
       {"chave": "funcionou", "texto": "O que funcionou nesta semana?"},
       {"chave": "atrapalhou", "texto": "O que atrapalhou?"},
       {"chave": "ajuste", "texto": "Que pequeno ajuste você quer fazer na próxima semana?"}
     ], "nota": "Que nota você dá para a sua semana?"}$j$,
     true)
  ) as i(tipo, nome, introducao, conteudo, provisorio)
where m.slug = 'tapi' and m.academia_id is null;

insert into public.pratica (metodo_id, pilar, titulo, resumo, conteudo, duracao_min, semana_liberacao, ordem)
select m.id, p.pilar, p.titulo, p.resumo, p.conteudo, p.duracao, p.semana, p.ordem
from public.metodo m,
  (values
    ('corpo', 'Respiração 6-3-6', 'Respiração nasal e ritmada para acalmar o corpo e ganhar foco.',
     E'Sente-se com a coluna confortável e os pés no chão.\n\nInspire pelo nariz contando 6 segundos. Segure o ar por 3 segundos. Solte devagar, contando 6 segundos.\n\nRepita por 5 minutos. Se ficar desconfortável, encurte as contagens e volte ao seu ritmo.',
     5, 1, 1),
    ('mente', 'Mindfulness de 1 minuto', 'Traga a mente para o presente em 60 segundos.',
     E'Pés no chão. Respire fundo uma vez.\n\nPerceba 3 coisas que você vê, 3 que você ouve e 3 que você sente no corpo.\n\nVolte ao que estava fazendo com a atenção no agora.',
     1, 1, 2),
    ('proposito', 'O que é importante hoje?', 'Uma pausa curta para alinhar o dia com o que importa para você.',
     E'Feche os olhos ou fixe o olhar em um ponto.\n\nPergunte-se em silêncio: "O que é realmente importante para mim hoje?" e "Como posso me alinhar com meu propósito neste momento?"\n\nPermita que uma palavra, imagem ou sensação apareça. Se quiser, anote no seu Diário.',
     3, 1, 3),
    ('emocoes', 'Respiração 4x4', 'Para atravessar uma emoção difícil com mais calma.',
     E'Inspire contando 4 segundos. Segure por 4. Solte por 4. Fique sem ar por 4.\n\nRepita de 4 a 6 ciclos. Depois, perceba como está o seu corpo e dê um nome ao que está sentindo, sem julgamento.',
     3, 1, 4),
    ('mente', 'Presença nas 4 dimensões', 'Uma prática guiada pelo corpo, coração, mente e propósito.',
     E'1. Corpo (1 minuto). Sinta os pés tocando o chão e o peso do corpo. Respire fundo três vezes. Solte os ombros e a mandíbula.\n\n2. Coração (2 minutos). Perceba o que está sentindo e nomeie, sem julgamento: "estou ansioso", "estou tranquilo". Apenas observe.\n\n3. Mente (2 minutos). Observe os pensamentos como nuvens passando no céu. Não precisa segui-los. Volte para a respiração sempre que se distrair.\n\n4. Propósito (2 minutos). Pergunte-se: "O que é realmente importante para mim hoje?"\n\nAo final, perceba se algo mudou. Se surgir desconforto, abra os olhos, mude de posição ou pare.',
     7, 2, 5),
    ('emocoes', 'Técnica STOP', 'Pausar antes de reagir.',
     E'Quando sentir uma emoção forte, siga quatro passos:\n\n1. Pausar: pare o que está fazendo.\n2. Observar: respire e perceba o corpo.\n3. Nomear: dê um nome à emoção, sem julgamento.\n4. Escolher: decida como quer responder.\n\nDepois, anote no Diário o que aconteceu e o que você escolheu.',
     2, 2, 6),
    ('corpo', 'Caminhada silenciosa', 'Meditação ativa: presença em movimento.',
     E'Caminhe por 10 minutos sem celular e sem fones.\n\nPreste atenção nos passos, na respiração e nos sons ao redor. Quando a mente se distrair, volte para os pés.\n\nFrase âncora: "O corpo é o portal da presença. A ação consciente é meditação."',
     10, 2, 7),
    ('emocoes', 'Journaling emocional', 'Escrever para entender o que você sente.',
     E'Escreva por 10 minutos, sem se corrigir:\n\nComo estou me sentindo agora? Onde sinto isso no corpo?\nQual é o estado emocional que eu desejo?\nO que posso fazer hoje para me aproximar dele?',
     10, 3, 8),
    ('proposito', 'Meus valores', 'Escolher os valores que guiam suas decisões.',
     E'Liste 5 valores que são importantes para você (por exemplo: saúde, família, liberdade, aprendizado).\n\nEscolha os 3 mais importantes e escreva por que cada um importa.\n\nA partir de amanhã, defina no Diário de 1 a 3 pequenos compromissos alinhados a esses valores.',
     10, 3, 9),
    ('mente', 'Revisão do dia', 'Fechar o dia celebrando pequenas vitórias.',
     E'Antes de dormir, responda em poucas linhas:\n\nO que funcionou hoje?\nO que posso ajustar amanhã?\nQual pequena vitória quero celebrar?',
     5, 4, 10)
  ) as p(pilar, titulo, resumo, conteudo, duracao, semana, ordem)
where m.slug = 'tapi' and m.academia_id is null;
