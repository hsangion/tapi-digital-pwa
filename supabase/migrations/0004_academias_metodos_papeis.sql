-- Incremento A · Academias, métodos e papéis por pessoa (MS Digital)
--
-- Prepara o banco para várias academias sem mudar nada para o aluno:
--  1. Academia (a MS é a primeira) e dono da plataforma.
--  2. Papéis por pessoa e por academia (membro_academia): a mesma pessoa pode ser
--     professora e aluna. perfil.papel continua existindo só por compatibilidade.
--  3. Método cadastrado (o T.A.P.I. entra no catálogo) e método da turma.
--  4. academia_id em todas as tabelas de dados, preenchido sozinho por gatilhos.
--  5. Uma matrícula ativa por aluno em cada academia.
--  6. Regras de acesso refeitas: ninguém vê dados de uma academia em que não tem papel.
--  7. Linha do tempo do aluno (evento), escrita por gatilhos.
--
-- Rode tudo de uma vez no SQL Editor do Supabase, como as anteriores.
-- Testada num Postgres 16 local com supabase/testes (duas academias de mentira).

begin;

-- ─────────────────────────────────────────────────────────────
-- 1. Academias e dono da plataforma.

create table public.academia (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  nome text not null check (char_length(trim(nome)) between 2 and 120),
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.academia is 'Academia que usa a MS Digital. Todo dado de aluno pertence a uma academia.';

create trigger academia_atualizado_em
  before update on public.academia
  for each row execute function public.tocar_atualizado_em();

insert into public.academia (slug, nome) values ('ms', 'Movimento e Saúde Integrada');

-- Dono da plataforma: um nível acima do admin de cada academia. Único que cria academias
-- e dá suporte a qualquer uma. Sem regras de acesso: o app não lê nem escreve aqui.
create table public.dono_plataforma (
  perfil_id uuid primary key references public.perfil (id) on delete cascade,
  criado_em timestamptz not null default now()
);

comment on table public.dono_plataforma is 'Dono da plataforma MS Digital (Herbert). Só muda pelo SQL Editor.';

alter table public.dono_plataforma enable row level security;
revoke all on public.dono_plataforma from anon, authenticated;

-- O primeiro admin cadastrado (a conta do Herbert, criada na fundação).
insert into public.dono_plataforma (perfil_id)
select id from public.perfil where papel = 'admin' order by criado_em limit 1;

create function public.e_dono_plataforma()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.dono_plataforma d where d.perfil_id = (select auth.uid()));
$$;

-- ─────────────────────────────────────────────────────────────
-- 2. Papéis por pessoa e por academia.

create table public.membro_academia (
  academia_id uuid not null references public.academia (id) on delete cascade,
  perfil_id uuid not null references public.perfil (id) on delete cascade,
  papel public.papel not null,
  ativo boolean not null default true,
  -- Permissão do professor para turmas do Funcional Kids (usada a partir do K1).
  habilita_kids boolean not null default false,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid() references public.perfil (id) on delete set null,
  atualizado_em timestamptz not null default now(),
  primary key (academia_id, perfil_id, papel)
);

comment on table public.membro_academia is 'Papel de uma pessoa numa academia. Uma linha por pessoa, academia e papel; ativo = false desliga sem apagar o histórico.';

create index membro_academia_perfil on public.membro_academia (perfil_id);

create trigger membro_academia_atualizado_em
  before update on public.membro_academia
  for each row execute function public.tocar_atualizado_em();

-- Copia o papel atual de cada pessoa para a MS.
insert into public.membro_academia (academia_id, perfil_id, papel, criado_por)
select a.id, p.id, p.papel, null
from public.perfil p
cross join public.academia a
where a.slug = 'ms';

-- ─────────────────────────────────────────────────────────────
-- 3. Funções de acesso (security definer evita recursão nas regras).

-- A pessoa logada tem este papel (ativo) nesta academia (ativa)?
create function public.tem_papel(academia_alvo uuid, papel_alvo public.papel)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.membro_academia m
    join public.academia a on a.id = m.academia_id
    where m.academia_id = academia_alvo
      and m.perfil_id = (select auth.uid())
      and m.papel = papel_alvo
      and m.ativo
      and a.ativa
  );
$$;

-- A pessoa logada tem algum papel nesta academia? (O dono da plataforma entra em todas.)
create function public.e_membro(academia_alvo uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.e_dono_plataforma()
    or exists (
      select 1
      from public.membro_academia m
      join public.academia a on a.id = m.academia_id
      where m.academia_id = academia_alvo and m.perfil_id = (select auth.uid()) and m.ativo and a.ativa
    );
$$;

create function public.e_admin(academia_alvo uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.e_dono_plataforma() or public.tem_papel(academia_alvo, 'admin');
$$;

-- Professor ou admin nesta academia. Diz só o papel, não quais alunos a pessoa pode ver.
create function public.e_equipe(academia_alvo uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.e_admin(academia_alvo) or public.tem_papel(academia_alvo, 'professor');
$$;

-- Academia em que a pessoa logada é equipe (a primeira), para quando o app não disser qual.
create function public.academia_da_equipe()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.academia_id
  from public.membro_academia m
  where m.perfil_id = (select auth.uid()) and m.ativo and m.papel in ('professor', 'admin')
  order by m.criado_em
  limit 1;
$$;

-- ─────────────────────────────────────────────────────────────
-- 4. Métodos.

create table public.metodo (
  id uuid primary key default gen_random_uuid(),
  -- Vazio = método do catálogo da plataforma (o T.A.P.I.). Preenchido = método próprio de uma academia.
  academia_id uuid references public.academia (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  nome text not null check (char_length(trim(nome)) between 2 and 60),
  nome_completo text check (char_length(nome_completo) <= 160),
  versao text not null default '1',
  descricao text check (char_length(descricao) <= 2000),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique nulls not distinct (academia_id, slug)
);

comment on table public.metodo is 'Método de trabalho (ex.: T.A.P.I.). Etapas e instrumentos entram no incremento 4.';

create trigger metodo_atualizado_em
  before update on public.metodo
  for each row execute function public.tocar_atualizado_em();

-- Quais métodos cada academia pode usar (a licença do T.A.P.I. mora aqui).
create table public.academia_metodo (
  academia_id uuid not null references public.academia (id) on delete cascade,
  metodo_id uuid not null references public.metodo (id) on delete cascade,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  primary key (academia_id, metodo_id)
);

comment on table public.academia_metodo is 'Métodos liberados para cada academia.';

-- Método próprio de uma academia só pode ser liberado para ela mesma.
create function public.conferir_academia_metodo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.metodo m
    where m.id = new.metodo_id and m.academia_id is not null and m.academia_id <> new.academia_id
  ) then
    raise exception 'Este método é de outra academia.';
  end if;
  return new;
end;
$$;

create trigger academia_metodo_confere
  before insert or update on public.academia_metodo
  for each row execute function public.conferir_academia_metodo();

insert into public.metodo (slug, nome, nome_completo, descricao)
values (
  'tapi',
  'T.A.P.I.',
  'Treinamento de Alta Performance Integral',
  'Método de Michel Sangion: jornada de 90 dias pelo Protocolo 4D (Diagnóstico, Direção, Disciplina e Desenvolvimento), cuidando das quatro dimensões: física, emocional, mental e espiritual.'
);

insert into public.academia_metodo (academia_id, metodo_id)
select a.id, m.id
from public.academia a, public.metodo m
where a.slug = 'ms' and m.slug = 'tapi' and m.academia_id is null;

-- ─────────────────────────────────────────────────────────────
-- 5. academia_id nas tabelas que já existem; método da turma.

alter table public.turma add column academia_id uuid references public.academia (id);
alter table public.turma add column metodo_id uuid references public.metodo (id);
alter table public.matricula add column academia_id uuid references public.academia (id);
alter table public.aceite_termos add column academia_id uuid references public.academia (id);
alter table public.questionario_saude add column academia_id uuid references public.academia (id);
alter table public.avaliacao_vitalidade add column academia_id uuid references public.academia (id);
alter table public.roda_performance add column academia_id uuid references public.academia (id);

update public.turma set academia_id = (select id from public.academia where slug = 'ms');
update public.turma
   set metodo_id = (select id from public.metodo where slug = 'tapi' and academia_id is null)
 where metodo = 'T.A.P.I.';
update public.matricula m set academia_id = t.academia_id from public.turma t where t.id = m.turma_id;
update public.aceite_termos set academia_id = (select id from public.academia where slug = 'ms');
update public.questionario_saude set academia_id = (select id from public.academia where slug = 'ms');
update public.avaliacao_vitalidade set academia_id = (select id from public.academia where slug = 'ms');
update public.roda_performance set academia_id = (select id from public.academia where slug = 'ms');

alter table public.turma alter column academia_id set not null;
alter table public.matricula alter column academia_id set not null;
alter table public.aceite_termos alter column academia_id set not null;
alter table public.questionario_saude alter column academia_id set not null;
alter table public.avaliacao_vitalidade alter column academia_id set not null;
alter table public.roda_performance alter column academia_id set not null;

alter table public.turma drop column metodo;
comment on column public.turma.metodo_id is 'Método da turma. Vazio = turma só de acompanhamento.';
comment on table public.turma is 'Turma de um professor numa academia, com um método (ou nenhum).';

create index turma_academia on public.turma (academia_id);
create index matricula_academia_aluno on public.matricula (academia_id, aluno_id);
create index aceite_termos_academia_aluno on public.aceite_termos (academia_id, aluno_id);
create index questionario_saude_academia_aluno on public.questionario_saude (academia_id, aluno_id);
create index avaliacao_vitalidade_academia_aluno on public.avaliacao_vitalidade (academia_id, aluno_id);
create index roda_performance_academia_aluno on public.roda_performance (academia_id, aluno_id);

-- Termos, rascunho da Vitalidade e Roda passam a valer por academia.
alter table public.aceite_termos drop constraint aceite_termos_aluno_id_versao_key;
alter table public.aceite_termos add constraint aceite_termos_aluno_academia_versao unique (aluno_id, academia_id, versao);

drop index public.avaliacao_vitalidade_um_rascunho;
create unique index avaliacao_vitalidade_um_rascunho
  on public.avaliacao_vitalidade (aluno_id, academia_id) where concluida_em is null;

alter table public.roda_performance drop constraint roda_performance_aluno_id_mes_jornada_key;
alter table public.roda_performance
  add constraint roda_performance_aluno_academia_mes unique (aluno_id, academia_id, mes_jornada);

-- ─────────────────────────────────────────────────────────────
-- 6. Uma matrícula ativa por aluno em cada academia.
drop index public.matricula_uma_ativa;
create unique index matricula_uma_ativa on public.matricula (academia_id, aluno_id) where status = 'ativa';

comment on table public.matricula is 'Aluno numa turma, com modalidade virtual, presencial ou híbrida. No máximo uma matrícula ativa por aluno em cada academia.';

-- ─────────────────────────────────────────────────────────────
-- 7. Gatilhos que preenchem e protegem academia_id.

-- Academia de um aluno, para quando o app não disser qual:
-- a da matrícula ativa mais recente; senão, a primeira em que ele é aluno; senão, qualquer uma.
create function public.academia_do_aluno(aluno uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select m.academia_id from public.matricula m
      where m.aluno_id = aluno and m.status = 'ativa'
      order by m.inicio desc, m.criado_em desc limit 1),
    (select ma.academia_id from public.membro_academia ma
      where ma.perfil_id = aluno and ma.papel = 'aluno' and ma.ativo
      order by ma.criado_em limit 1),
    (select ma.academia_id from public.membro_academia ma
      where ma.perfil_id = aluno and ma.ativo
      order by ma.criado_em limit 1)
  );
$$;


-- A academia de um registro nunca muda depois de gravado.
create function public.impedir_troca_de_academia()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.academia_id is distinct from old.academia_id then
    raise exception 'A academia de um registro não pode ser trocada.';
  end if;
  return new;
end;
$$;

create trigger turma_academia_fixa before update of academia_id on public.turma
  for each row execute function public.impedir_troca_de_academia();
create trigger matricula_academia_fixa before update of academia_id on public.matricula
  for each row execute function public.impedir_troca_de_academia();
create trigger aceite_termos_academia_fixa before update of academia_id on public.aceite_termos
  for each row execute function public.impedir_troca_de_academia();
create trigger questionario_saude_academia_fixa before update of academia_id on public.questionario_saude
  for each row execute function public.impedir_troca_de_academia();
create trigger avaliacao_vitalidade_academia_fixa before update of academia_id on public.avaliacao_vitalidade
  for each row execute function public.impedir_troca_de_academia();
create trigger roda_performance_academia_fixa before update of academia_id on public.roda_performance
  for each row execute function public.impedir_troca_de_academia();

-- Turma: sem academia informada, usa a academia em que a pessoa logada é equipe.
-- O método precisa estar liberado para a academia.
create function public.preencher_academia_da_turma()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.academia_id is null then
    new.academia_id := public.academia_da_equipe();
    if new.academia_id is null then
      raise exception 'Informe a academia da turma.';
    end if;
  end if;
  if new.metodo_id is not null and not exists (
    select 1 from public.academia_metodo am
    where am.academia_id = new.academia_id and am.metodo_id = new.metodo_id and am.ativo
  ) then
    raise exception 'Este método não está liberado para esta academia.';
  end if;
  return new;
end;
$$;

create trigger turma_academia
  before insert or update of metodo_id on public.turma
  for each row execute function public.preencher_academia_da_turma();

-- O responsável pela turma precisa ser professor ou admin na academia da turma.
create or replace function public.conferir_professor_da_turma()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.membro_academia m
    where m.perfil_id = new.professor_id and m.academia_id = new.academia_id
      and m.papel in ('professor', 'admin') and m.ativo
  ) then
    raise exception 'O responsável pela turma precisa ser professor ou admin nesta academia.';
  end if;
  return new;
end;
$$;

-- Os gatilhos rodam em ordem alfabética: turma_academia antes de turma_confere_professor.
drop trigger turma_confere_professor on public.turma;
create trigger turma_confere_professor
  before insert or update of professor_id, academia_id on public.turma
  for each row execute function public.conferir_professor_da_turma();

-- Matrícula: a academia é sempre a da turma, e o aluno precisa ser aluno nela.
create function public.preencher_academia_da_matricula()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select t.academia_id into new.academia_id from public.turma t where t.id = new.turma_id;
  if not exists (
    select 1 from public.membro_academia m
    where m.perfil_id = new.aluno_id and m.academia_id = new.academia_id and m.papel = 'aluno' and m.ativo
  ) then
    raise exception 'Esta pessoa não tem o papel de aluno nesta academia.';
  end if;
  return new;
end;
$$;

create trigger matricula_academia
  before insert on public.matricula
  for each row execute function public.preencher_academia_da_matricula();

-- Termos e questionário de saúde: sem academia informada, usa a academia do aluno.
create function public.preencher_academia_do_aluno()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.academia_id is null then
    new.academia_id := public.academia_do_aluno(new.aluno_id);
    if new.academia_id is null then
      raise exception 'Esta pessoa não está ligada a nenhuma academia.';
    end if;
  end if;
  return new;
end;
$$;

create trigger aceite_termos_academia
  before insert on public.aceite_termos
  for each row execute function public.preencher_academia_do_aluno();
create trigger questionario_saude_academia
  before insert on public.questionario_saude
  for each row execute function public.preencher_academia_do_aluno();

-- Vitalidade e Roda: academia e matrícula andam juntas.
-- Sem academia, usa a da matrícula informada ou a do aluno; sem matrícula, liga à matrícula
-- ativa do aluno naquela academia (se houver).
create or replace function public.ligar_matricula_ativa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.academia_id is null and new.matricula_id is not null then
    select m.academia_id into new.academia_id from public.matricula m where m.id = new.matricula_id;
  end if;
  if new.academia_id is null then
    new.academia_id := public.academia_do_aluno(new.aluno_id);
    if new.academia_id is null then
      raise exception 'Esta pessoa não está ligada a nenhuma academia.';
    end if;
  end if;

  if new.matricula_id is null then
    select m.id into new.matricula_id
    from public.matricula m
    where m.aluno_id = new.aluno_id and m.academia_id = new.academia_id and m.status = 'ativa';
  elsif not exists (
    select 1 from public.matricula m
    where m.id = new.matricula_id and m.aluno_id = new.aluno_id and m.academia_id = new.academia_id
  ) then
    raise exception 'A matrícula não é deste aluno nesta academia.';
  end if;
  return new;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 8. Pessoas: perfil.papel acompanha o papel principal; contas novas entram numa academia.

-- perfil.papel = o papel mais alto ativo da pessoa (admin > professor > aluno), só para compatibilidade.
create function public.sincronizar_papel_do_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pessoa uuid := coalesce(new.perfil_id, old.perfil_id);
  principal public.papel;
begin
  select m.papel into principal
  from public.membro_academia m
  where m.perfil_id = pessoa and m.ativo
  order by case m.papel when 'admin' then 0 when 'professor' then 1 else 2 end
  limit 1;

  update public.perfil
     set papel = coalesce(principal, 'aluno')
   where id = pessoa and papel is distinct from coalesce(principal, 'aluno');
  return null;
end;
$$;

create trigger membro_academia_sincroniza_perfil
  after insert or update or delete on public.membro_academia
  for each row execute function public.sincronizar_papel_do_perfil();

-- Protege a academia de ficar sem dono: ninguém tira o próprio admin, e quem tem turmas
-- ativas não perde o último papel de equipe sem antes passar as turmas.
create function public.conferir_mudanca_de_papel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  antes public.membro_academia := coalesce(old, new);
begin
  if tg_op = 'UPDATE' and new.ativo then
    return new;
  end if;
  if not antes.ativo then
    return coalesce(new, old);
  end if;

  if antes.papel = 'admin' and antes.perfil_id = (select auth.uid()) then
    raise exception 'Você não pode tirar o seu próprio acesso de admin.' using errcode = '42501';
  end if;

  if antes.papel in ('professor', 'admin')
    and exists (
      select 1 from public.turma t
      where t.professor_id = antes.perfil_id and t.academia_id = antes.academia_id and t.ativa
    )
    and not exists (
      select 1 from public.membro_academia m
      where m.perfil_id = antes.perfil_id and m.academia_id = antes.academia_id and m.ativo
        and m.papel in ('professor', 'admin') and m.papel <> antes.papel
    )
  then
    raise exception 'Esta pessoa é professora de turmas ativas. Passe as turmas para outro professor antes.'
      using errcode = '42501';
  end if;

  return coalesce(new, old);
end;
$$;

create trigger membro_academia_confere
  before update of ativo or delete on public.membro_academia
  for each row execute function public.conferir_mudanca_de_papel();

-- Conta nova: além do perfil, ganha papel numa academia.
-- A academia e os papéis vêm de app_metadata (que só o servidor define; a pessoa não consegue
-- mudar). Sem nada informado: papel aluno na academia mais antiga (a MS).
create or replace function public.criar_perfil_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  academia_escolhida uuid;
  papeis public.papel[];
  autor uuid;
begin
  insert into public.perfil (id, email, nome)
  values (new.id, lower(new.email), new.raw_user_meta_data ->> 'nome');

  select a.id into academia_escolhida
  from public.academia a
  where a.id::text = new.raw_app_meta_data ->> 'academia_id';
  if academia_escolhida is null then
    select a.id into academia_escolhida from public.academia a where a.ativa order by a.criado_em limit 1;
  end if;
  if academia_escolhida is null then
    return new;
  end if;

  if jsonb_typeof(new.raw_app_meta_data -> 'papeis') = 'array' then
    select array_agg(distinct v::public.papel) into papeis
    from jsonb_array_elements_text(new.raw_app_meta_data -> 'papeis') as v
    where v in ('aluno', 'professor', 'admin');
  end if;
  if papeis is null or cardinality(papeis) = 0 then
    papeis := array['aluno']::public.papel[];
  end if;

  select p.id into autor from public.perfil p where p.id::text = new.raw_app_meta_data ->> 'criado_por';

  insert into public.membro_academia (academia_id, perfil_id, papel, criado_por)
  select academia_escolhida, new.id, unnest(papeis), autor
  on conflict do nothing;

  return new;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 9. Funções de acesso por aluno, turma e pessoa.

-- A pessoa logada é o professor da turma (com papel de equipe na academia) ou admin da academia?
create or replace function public.e_professor_da_turma(turma uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.turma t
    where t.id = turma
      and (
        public.e_admin(t.academia_id)
        or (t.professor_id = (select auth.uid()) and public.e_equipe(t.academia_id))
      )
  );
$$;

-- A pessoa logada pode ver os dados deste aluno nesta academia?
-- O próprio aluno, o admin da academia, ou o professor de uma turma da academia em que o aluno
-- está matriculado. Se a matrícula foi encerrada, o professor continua vendo o histórico, a menos
-- que o aluno tenha passado para outro professor na mesma academia.
create function public.pode_ver_aluno(aluno uuid, academia_alvo uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select aluno = (select auth.uid())
    or public.e_admin(academia_alvo)
    or (
      public.e_equipe(academia_alvo)
      and exists (
        select 1
        from public.matricula m
        join public.turma t on t.id = m.turma_id
        where m.aluno_id = aluno
          and m.academia_id = academia_alvo
          and t.professor_id = (select auth.uid())
          and (
            m.status <> 'encerrada'
            or not exists (
              select 1
              from public.matricula m2
              join public.turma t2 on t2.id = m2.turma_id
              where m2.aluno_id = aluno and m2.academia_id = academia_alvo and m2.status <> 'encerrada'
                and t2.professor_id <> (select auth.uid())
            )
          )
      )
    );
$$;

-- A pessoa logada pode ver o perfil (nome, e-mail) desta pessoa?
-- Ela mesma, o admin de uma academia em que a pessoa tem papel, ou o professor dela.
create function public.pode_ver_perfil(pessoa uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select pessoa = (select auth.uid())
    or public.e_dono_plataforma()
    or exists (
      select 1 from public.membro_academia m
      where m.perfil_id = pessoa and public.e_admin(m.academia_id)
    )
    or exists (
      select 1 from public.matricula m
      where m.aluno_id = pessoa and public.pode_ver_aluno(pessoa, m.academia_id)
    );
$$;

-- ─────────────────────────────────────────────────────────────
-- 10. Matricular pelo e-mail e "meu professor", agora por academia.
-- A pessoa precisa ter papel de aluno na academia da turma. Se ela já é da academia com outro
-- papel (por exemplo, um professor que vai fazer a jornada), o admin pode matriculá-la e o
-- papel de aluno é dado na hora.
create or replace function public.matricular_por_email(turma uuid, email_aluno text, modalidade_aluno public.modalidade)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  academia_turma uuid;
  professor_turma uuid;
  aluno uuid;
  nova uuid;
begin
  select t.academia_id, t.professor_id into academia_turma, professor_turma
  from public.turma t where t.id = turma;

  if academia_turma is null or not public.e_professor_da_turma(turma) then
    raise exception 'Só o professor da turma ou um admin pode matricular.' using errcode = '42501';
  end if;

  select p.id into aluno from public.perfil p where p.email = lower(trim(email_aluno));
  if aluno is null or not exists (
    select 1 from public.membro_academia m where m.perfil_id = aluno and m.academia_id = academia_turma
  ) then
    raise exception 'Nenhuma conta com este e-mail nesta academia.' using errcode = 'P0002';
  end if;

  if aluno = professor_turma then
    raise exception 'O professor da turma não pode ser aluno dela. Matricule-o na turma de outro professor.'
      using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.membro_academia m
    where m.perfil_id = aluno and m.academia_id = academia_turma and m.papel = 'aluno' and m.ativo
  ) then
    if public.e_admin(academia_turma) then
      insert into public.membro_academia (academia_id, perfil_id, papel)
      values (academia_turma, aluno, 'aluno')
      on conflict (academia_id, perfil_id, papel) do update set ativo = true;
    else
      raise exception 'Esta pessoa não é aluna desta academia. Peça a um admin para matriculá-la.'
        using errcode = '42501';
    end if;
  end if;

  if exists (
    select 1 from public.matricula m
    where m.aluno_id = aluno and m.turma_id = turma and m.status = 'ativa'
  ) then
    raise exception 'Este aluno já está nesta turma.' using errcode = '23505';
  end if;

  if not public.e_admin(academia_turma) and exists (
    select 1 from public.matricula m
    join public.turma t on t.id = m.turma_id
    where m.aluno_id = aluno and m.academia_id = academia_turma and m.status = 'ativa'
      and t.professor_id <> (select auth.uid())
  ) then
    raise exception 'Este aluno está com outro professor. Peça a troca a um admin.' using errcode = '42501';
  end if;

  update public.matricula
     set status = 'encerrada', fim = greatest(current_date, inicio)
   where aluno_id = aluno and academia_id = academia_turma and status = 'ativa';

  insert into public.matricula (aluno_id, turma_id, modalidade)
  values (aluno, turma, modalidade_aluno)
  returning id into nova;

  update public.avaliacao_vitalidade set matricula_id = nova
   where aluno_id = aluno and academia_id = academia_turma and matricula_id is null;
  update public.roda_performance set matricula_id = nova
   where aluno_id = aluno and academia_id = academia_turma and matricula_id is null;

  return nova;
end;
$$;

revoke execute on function public.matricular_por_email(uuid, text, public.modalidade) from public, anon;
grant execute on function public.matricular_por_email(uuid, text, public.modalidade) to authenticated;

-- Professor, turma, modalidade e método da matrícula ativa do aluno logado
-- (na academia informada ou, sem ela, na matrícula ativa mais recente).
drop function public.meu_professor();
create function public.meu_professor(academia_alvo uuid default null)
returns table (professor_nome text, turma_nome text, modalidade public.modalidade, metodo_nome text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.nome, t.nome, m.modalidade, me.nome
  from public.matricula m
  join public.turma t on t.id = m.turma_id
  join public.perfil p on p.id = t.professor_id
  left join public.metodo me on me.id = t.metodo_id
  where m.aluno_id = (select auth.uid()) and m.status = 'ativa'
    and (academia_alvo is null or m.academia_id = academia_alvo)
  order by m.inicio desc, m.criado_em desc
  limit 1;
$$;

revoke execute on function public.meu_professor(uuid) from public, anon;
grant execute on function public.meu_professor(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 11. Regras de acesso refeitas com a academia.

-- Apaga as regras antigas das tabelas que já existem (são todas recriadas abaixo).
do $$
declare
  r record;
begin
  for r in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('perfil', 'turma', 'matricula', 'aceite_termos', 'questionario_saude',
                        'avaliacao_vitalidade', 'roda_performance')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end;
$$;

-- Academias, métodos e papéis.
alter table public.academia enable row level security;
alter table public.metodo enable row level security;
alter table public.academia_metodo enable row level security;
alter table public.membro_academia enable row level security;

create policy "membro lê a própria academia"
  on public.academia for select to authenticated
  using (public.e_membro(id));

create policy "métodos do catálogo e da própria academia"
  on public.metodo for select to authenticated
  using (academia_id is null or public.e_membro(academia_id));

create policy "membro lê os métodos liberados"
  on public.academia_metodo for select to authenticated
  using (public.e_membro(academia_id));

create policy "cada um lê os próprios papéis, admin os da academia"
  on public.membro_academia for select to authenticated
  using (perfil_id = (select auth.uid()) or public.e_admin(academia_id));

create policy "admin dá papéis na academia"
  on public.membro_academia for insert to authenticated
  with check (public.e_admin(academia_id) and criado_por = (select auth.uid()));

create policy "admin liga e desliga papéis na academia"
  on public.membro_academia for update to authenticated
  using (public.e_admin(academia_id))
  with check (public.e_admin(academia_id));

-- Papel nunca é apagado (desliga com ativo = false); o admin muda só ativo e Kids.
revoke update, delete on public.membro_academia from anon, authenticated;
grant update (ativo, habilita_kids) on public.membro_academia to authenticated;

-- Perfil.
create policy "ler o próprio perfil, dos próprios alunos ou ser admin"
  on public.perfil for select to authenticated
  using (public.pode_ver_perfil(id));

create policy "editar o próprio perfil"
  on public.perfil for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "admin edita perfis da academia"
  on public.perfil for update to authenticated
  using (exists (
    select 1 from public.membro_academia m
    where m.perfil_id = perfil.id and public.e_admin(m.academia_id)
  ));

-- O papel não muda mais pelo perfil: muda em membro_academia.
revoke update on public.perfil from anon, authenticated;
grant update (nome, horario_lembrete) on public.perfil to authenticated;

-- Turmas.
create policy "professor lê as suas turmas, aluno a sua, admin as da academia"
  on public.turma for select to authenticated
  using (
    (professor_id = (select auth.uid()) and public.e_membro(academia_id))
    or public.e_admin(academia_id)
    or public.aluno_da_turma(id)
  );

create policy "professor cria turma para si, admin para qualquer professor"
  on public.turma for insert to authenticated
  with check (
    (public.e_equipe(academia_id) and professor_id = (select auth.uid()))
    or public.e_admin(academia_id)
  );

create policy "professor edita as próprias turmas, admin as da academia"
  on public.turma for update to authenticated
  using (public.e_professor_da_turma(id))
  with check (
    (public.e_equipe(academia_id) and professor_id = (select auth.uid()))
    or public.e_admin(academia_id)
  );

revoke update on public.turma from anon, authenticated;
grant update (nome, modalidade, ativa, professor_id, metodo_id) on public.turma to authenticated;

-- Matrículas.
create policy "aluno lê as próprias matrículas, professor as da turma"
  on public.matricula for select to authenticated
  using (aluno_id = (select auth.uid()) or public.e_professor_da_turma(turma_id));

create policy "admin matricula direto"
  on public.matricula for insert to authenticated
  with check (public.e_admin(academia_id));

create policy "professor altera matrículas da própria turma"
  on public.matricula for update to authenticated
  using (public.e_professor_da_turma(turma_id))
  with check (public.e_professor_da_turma(turma_id));
-- (Continua valendo da 0003: pelo app só mudam modalidade, status e fim.)

-- Aceite dos termos.
create policy "aluno registra o próprio aceite"
  on public.aceite_termos for insert to authenticated
  with check (aluno_id = (select auth.uid()) and public.e_membro(academia_id));

create policy "aluno lê o próprio aceite, professor os dos seus alunos"
  on public.aceite_termos for select to authenticated
  using (public.pode_ver_aluno(aluno_id, academia_id));

-- Questionário de saúde.
create policy "aluno responde o próprio questionário"
  on public.questionario_saude for insert to authenticated
  with check (
    aluno_id = (select auth.uid()) and public.e_membro(academia_id)
    and liberado_por is null and liberado_em is null
  );

create policy "aluno e professor leem o questionário"
  on public.questionario_saude for select to authenticated
  using (public.pode_ver_aluno(aluno_id, academia_id));

-- Quem libera é a equipe que acompanha o aluno, nunca o próprio aluno (mesmo sendo professor).
create policy "professor libera o treino dos seus alunos"
  on public.questionario_saude for update to authenticated
  using (
    aluno_id <> (select auth.uid())
    and public.e_equipe(academia_id) and public.pode_ver_aluno(aluno_id, academia_id)
  )
  with check (
    aluno_id <> (select auth.uid()) and liberado_por = (select auth.uid())
    and public.e_equipe(academia_id) and public.pode_ver_aluno(aluno_id, academia_id)
  );

revoke update on public.questionario_saude from anon, authenticated;
grant update (liberado_por, liberado_em) on public.questionario_saude to authenticated;

-- Avaliação de Vitalidade.
create policy "aluno inicia a própria avaliação"
  on public.avaliacao_vitalidade for insert to authenticated
  with check (aluno_id = (select auth.uid()) and public.e_membro(academia_id));

create policy "aluno continua a própria avaliação"
  on public.avaliacao_vitalidade for update to authenticated
  using (aluno_id = (select auth.uid()) and concluida_em is null)
  with check (aluno_id = (select auth.uid()) and public.e_membro(academia_id));

create policy "aluno e professor leem as avaliações"
  on public.avaliacao_vitalidade for select to authenticated
  using (public.pode_ver_aluno(aluno_id, academia_id));

-- Roda da Performance.
create policy "aluno registra a própria roda"
  on public.roda_performance for insert to authenticated
  with check (aluno_id = (select auth.uid()) and public.e_membro(academia_id));

create policy "aluno corrige a própria roda no mesmo dia"
  on public.roda_performance for update to authenticated
  using (aluno_id = (select auth.uid()) and respondida_em > now() - interval '1 day')
  with check (aluno_id = (select auth.uid()) and public.e_membro(academia_id));

create policy "aluno lê as próprias rodas, professor as dos seus alunos"
  on public.roda_performance for select to authenticated
  using (public.pode_ver_aluno(aluno_id, academia_id));

-- As versões antigas (sem academia) saem para nenhuma regra usá-las por engano.
drop function public.pode_ver_aluno(uuid);
drop function public.e_admin();
drop function public.e_equipe();

-- ─────────────────────────────────────────────────────────────
-- 12. Linha do tempo do aluno.

create type public.origem_registro as enum ('aluno', 'professor', 'agente', 'sistema', 'importacao');

create table public.evento (
  id bigint generated always as identity primary key,
  academia_id uuid not null references public.academia (id) on delete cascade,
  aluno_id uuid references public.perfil (id) on delete cascade,
  matricula_id uuid references public.matricula (id) on delete set null,
  tipo text not null check (tipo ~ '^[a-z_]{3,60}$'),
  origem public.origem_registro not null,
  autor_id uuid references public.perfil (id) on delete set null,
  ocorrido_em timestamptz not null default now(),
  dados jsonb not null default '{}'
);

comment on table public.evento is 'Linha do tempo: fatos da jornada do aluno, gravados por gatilhos. Só inclusão.';

create index evento_aluno on public.evento (academia_id, aluno_id, ocorrido_em desc);

alter table public.evento enable row level security;

create policy "aluno vê a sua linha do tempo, professor a dos seus alunos"
  on public.evento for select to authenticated
  using (
    (aluno_id is not null and public.pode_ver_aluno(aluno_id, academia_id))
    or public.e_admin(academia_id)
  );

revoke insert, update, delete, truncate on public.evento from anon, authenticated;

-- Grava um evento. Origem: sem sessão = sistema; o próprio aluno = aluno; outra pessoa = professor.
-- (O papel agente entra com o MS Agents.)
create function public.registrar_evento(
  academia_alvo uuid, aluno uuid, matricula uuid, tipo_evento text, dados_evento jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  autor uuid := (select auth.uid());
begin
  insert into public.evento (academia_id, aluno_id, matricula_id, tipo, origem, autor_id, dados)
  values (
    academia_alvo, aluno, matricula, tipo_evento,
    case when autor is null then 'sistema' when autor = aluno then 'aluno' else 'professor' end::public.origem_registro,
    autor,
    coalesce(dados_evento, '{}')
  );
end;
$$;

revoke execute on function public.registrar_evento(uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

create function public.evento_matricula()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.registrar_evento(new.academia_id, new.aluno_id, new.id, 'matricula_criada',
      jsonb_build_object('turma_id', new.turma_id, 'modalidade', new.modalidade));
  else
    if new.status is distinct from old.status then
      perform public.registrar_evento(new.academia_id, new.aluno_id, new.id,
        case new.status when 'ativa' then 'matricula_reativada' when 'pausada' then 'matricula_pausada'
          else 'matricula_encerrada' end,
        jsonb_build_object('turma_id', new.turma_id, 'status_anterior', old.status));
    end if;
    if new.modalidade is distinct from old.modalidade then
      perform public.registrar_evento(new.academia_id, new.aluno_id, new.id, 'modalidade_alterada',
        jsonb_build_object('de', old.modalidade, 'para', new.modalidade));
    end if;
  end if;
  return null;
end;
$$;

create trigger matricula_evento
  after insert or update of status, modalidade on public.matricula
  for each row execute function public.evento_matricula();

create function public.evento_aceite_termos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.registrar_evento(new.academia_id, new.aluno_id, null, 'termos_aceitos',
    jsonb_build_object('versao', new.versao));
  return null;
end;
$$;

create trigger aceite_termos_evento
  after insert on public.aceite_termos
  for each row execute function public.evento_aceite_termos();

create function public.evento_questionario_saude()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.registrar_evento(new.academia_id, new.aluno_id, null, 'questionario_saude_respondido',
      jsonb_build_object('questionario_id', new.id, 'risco', new.risco));
  elsif new.liberado_em is not null and old.liberado_em is null then
    perform public.registrar_evento(new.academia_id, new.aluno_id, null, 'treino_liberado',
      jsonb_build_object('questionario_id', new.id));
  end if;
  return null;
end;
$$;

create trigger questionario_saude_evento
  after insert or update of liberado_em on public.questionario_saude
  for each row execute function public.evento_questionario_saude();

create function public.evento_vitalidade()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.concluida_em is not null and (tg_op = 'INSERT' or old.concluida_em is null) then
    perform public.registrar_evento(new.academia_id, new.aluno_id, new.matricula_id, 'vitalidade_concluida',
      jsonb_build_object(
        'avaliacao_id', new.id, 'total', new.total, 'faixa', new.faixa,
        'fisico', new.subtotal_fisico, 'emocional', new.subtotal_emocional,
        'mental', new.subtotal_mental, 'espiritual', new.subtotal_espiritual
      ));
  end if;
  return null;
end;
$$;

create trigger avaliacao_vitalidade_evento
  after insert or update of concluida_em on public.avaliacao_vitalidade
  for each row execute function public.evento_vitalidade();

create function public.evento_roda()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.registrar_evento(new.academia_id, new.aluno_id, new.matricula_id,
    case tg_op when 'INSERT' then 'roda_registrada' else 'roda_corrigida' end,
    jsonb_build_object(
      'mes_jornada', new.mes_jornada, 'corpo', new.corpo, 'mente', new.mente,
      'emocoes', new.emocoes, 'proposito', new.proposito
    ));
  return null;
end;
$$;

create trigger roda_performance_evento
  after insert or update of corpo, mente, emocoes, proposito on public.roda_performance
  for each row execute function public.evento_roda();

-- Os fatos que já aconteceram entram na linha do tempo como importação.
insert into public.evento (academia_id, aluno_id, matricula_id, tipo, origem, ocorrido_em, dados)
select academia_id, aluno_id, id, 'matricula_criada', 'importacao'::public.origem_registro, criado_em,
       jsonb_build_object('turma_id', turma_id, 'modalidade', modalidade, 'status_atual', status)
from public.matricula
union all
select academia_id, aluno_id, null, 'termos_aceitos', 'importacao', aceito_em,
       jsonb_build_object('versao', versao)
from public.aceite_termos
union all
select academia_id, aluno_id, null, 'questionario_saude_respondido', 'importacao', respondido_em,
       jsonb_build_object('questionario_id', id, 'risco', risco)
from public.questionario_saude
union all
select academia_id, aluno_id, null, 'treino_liberado', 'importacao', liberado_em,
       jsonb_build_object('questionario_id', id)
from public.questionario_saude where liberado_em is not null
union all
select academia_id, aluno_id, matricula_id, 'vitalidade_concluida', 'importacao', concluida_em,
       jsonb_build_object('avaliacao_id', id, 'total', total, 'faixa', faixa,
         'fisico', subtotal_fisico, 'emocional', subtotal_emocional,
         'mental', subtotal_mental, 'espiritual', subtotal_espiritual)
from public.avaliacao_vitalidade where concluida_em is not null
union all
select academia_id, aluno_id, matricula_id, 'roda_registrada', 'importacao', respondida_em,
       jsonb_build_object('mes_jornada', mes_jornada, 'corpo', corpo, 'mente', mente,
         'emocoes', emocoes, 'proposito', proposito)
from public.roda_performance;

-- Funções internas dos gatilhos não são chamadas pelo app.
revoke execute on function public.academia_do_aluno(uuid) from public, anon, authenticated;

commit;

-- Avisa a API do Supabase que o esquema mudou.
notify pgrst, 'reload schema';
