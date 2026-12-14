-- Incremento P · Professores e turmas (MS Digital)
--
-- 1. O papel 'treinador' passa a se chamar 'professor'.
-- 2. Turmas (cada uma com um professor) e matrículas (aluno + turma + modalidade).
-- 3. Diagnóstico ligado à matrícula (avaliação de vitalidade e roda da performance).
-- 4. Regras de acesso: cada professor vê só os alunos das próprias turmas.
--    O admin continua vendo tudo. Cada aluno continua vendo só o que é dele.
--
-- Rode tudo de uma vez no SQL Editor do Supabase, como as anteriores.

-- ─────────────────────────────────────────────────────────────
-- 1. Papel 'treinador' vira 'professor'.
alter type public.papel rename value 'treinador' to 'professor';

comment on table public.perfil is 'Aluno, professor ou administrador da MS Digital.';

-- ─────────────────────────────────────────────────────────────
-- 2. Turmas e matrículas.
create type public.modalidade as enum ('virtual', 'presencial', 'hibrido');
create type public.status_matricula as enum ('ativa', 'pausada', 'encerrada');

create table public.turma (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(trim(nome)) between 2 and 80),
  professor_id uuid not null references public.perfil (id),
  -- Formato principal da turma; cada matrícula pode ter a sua modalidade.
  modalidade public.modalidade not null default 'virtual',
  metodo text not null default 'T.A.P.I.',
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.turma is 'Turma de um professor. O método usado na turma (por enquanto, sempre T.A.P.I.).';

create index turma_professor on public.turma (professor_id);

create trigger turma_atualizado_em
  before update on public.turma
  for each row execute function public.tocar_atualizado_em();

create table public.matricula (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.perfil (id) on delete cascade,
  turma_id uuid not null references public.turma (id),
  modalidade public.modalidade not null,
  status public.status_matricula not null default 'ativa',
  inicio date not null default current_date,
  fim date,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (fim is null or fim >= inicio)
);

comment on table public.matricula is 'Aluno numa turma, com modalidade virtual, presencial ou híbrida. Cada aluno tem no máximo uma matrícula ativa.';

create unique index matricula_uma_ativa on public.matricula (aluno_id) where status = 'ativa';
create index matricula_turma on public.matricula (turma_id);

create trigger matricula_atualizado_em
  before update on public.matricula
  for each row execute function public.tocar_atualizado_em();

-- ─────────────────────────────────────────────────────────────
-- 3. Funções de acesso (security definer evita recursão nas regras).

create or replace function public.e_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.papel_atual() = 'admin', false);
$$;

-- Professor ou admin. Diz só o papel, não quais alunos a pessoa pode ver.
create or replace function public.e_equipe()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.papel_atual() in ('professor', 'admin'), false);
$$;

-- A pessoa logada é o professor da turma (ou admin)?
create function public.e_professor_da_turma(turma uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.e_admin()
    or (
      public.papel_atual() = 'professor'
      and exists (select 1 from public.turma t where t.id = turma and t.professor_id = (select auth.uid()))
    );
$$;

-- A pessoa logada pode ver os dados deste aluno?
-- O próprio aluno, o admin, ou o professor de uma turma em que o aluno está matriculado.
-- Se a matrícula foi encerrada, o professor continua vendo o histórico, a menos que
-- o aluno tenha passado para outro professor.
create function public.pode_ver_aluno(aluno uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select aluno = (select auth.uid())
    or public.e_admin()
    or (
      public.papel_atual() = 'professor'
      and exists (
        select 1
        from public.matricula m
        join public.turma t on t.id = m.turma_id
        where m.aluno_id = aluno
          and t.professor_id = (select auth.uid())
          and (
            m.status <> 'encerrada'
            or not exists (
              select 1
              from public.matricula m2
              join public.turma t2 on t2.id = m2.turma_id
              where m2.aluno_id = aluno and m2.status <> 'encerrada'
                and t2.professor_id <> (select auth.uid())
            )
          )
      )
    );
$$;

-- O aluno logado está ou esteve matriculado nesta turma?
create function public.aluno_da_turma(turma uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.matricula m
    where m.turma_id = turma and m.aluno_id = (select auth.uid())
  );
$$;

-- ─────────────────────────────────────────────────────────────
-- 4. Regras de acesso de turma e matrícula.
alter table public.turma enable row level security;
alter table public.matricula enable row level security;

create policy "professor lê as próprias turmas, aluno a sua, admin todas"
  on public.turma for select to authenticated
  using (professor_id = (select auth.uid()) or public.e_admin() or public.aluno_da_turma(id));

create policy "professor cria turma para si, admin para qualquer professor"
  on public.turma for insert to authenticated
  with check (
    (public.papel_atual() = 'professor' and professor_id = (select auth.uid()))
    or public.e_admin()
  );

create policy "professor edita as próprias turmas, admin todas"
  on public.turma for update to authenticated
  using (public.e_professor_da_turma(id))
  with check (
    (public.papel_atual() = 'professor' and professor_id = (select auth.uid()))
    or public.e_admin()
  );

create policy "aluno lê as próprias matrículas, professor as da turma"
  on public.matricula for select to authenticated
  using (aluno_id = (select auth.uid()) or public.e_professor_da_turma(turma_id));

-- Matricular pelo app passa pela função matricular_por_email (abaixo), que confere
-- se o aluno não está com outro professor. Direto na tabela, só o admin.
create policy "admin matricula direto"
  on public.matricula for insert to authenticated
  with check (public.e_admin());

-- O professor muda só modalidade, situação e data de fim (nunca o aluno nem a turma).
create policy "professor altera matrículas da própria turma"
  on public.matricula for update to authenticated
  using (public.e_professor_da_turma(turma_id))
  with check (public.e_professor_da_turma(turma_id));

revoke update on public.matricula from authenticated;
grant update (modalidade, status, fim) on public.matricula to authenticated;

-- O responsável pela turma precisa ser professor ou admin.
create function public.conferir_professor_da_turma()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.perfil p where p.id = new.professor_id and p.papel in ('professor', 'admin')
  ) then
    raise exception 'O responsável pela turma precisa ter o papel professor ou admin.';
  end if;
  return new;
end;
$$;

create trigger turma_confere_professor
  before insert or update of professor_id on public.turma
  for each row execute function public.conferir_professor_da_turma();

-- ─────────────────────────────────────────────────────────────
-- 5. Matricular pelo e-mail.
-- O aluno precisa já ter conta (cadastrada no Supabase ou, depois, pela Hotmart).
-- Se ele tinha outra matrícula ativa com o mesmo professor, ela é encerrada (troca de turma).
-- Se a matrícula ativa é com outro professor, só o admin pode trocar.
-- Diagnósticos feitos antes da matrícula passam a apontar para ela.
create function public.matricular_por_email(turma uuid, email_aluno text, modalidade_aluno public.modalidade)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  aluno uuid;
  nova uuid;
begin
  if not public.e_professor_da_turma(turma) then
    raise exception 'Só o professor da turma ou um admin pode matricular.' using errcode = '42501';
  end if;

  select p.id into aluno from public.perfil p where p.email = lower(trim(email_aluno));
  if aluno is null then
    raise exception 'Nenhuma conta com este e-mail.' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.matricula m
    where m.aluno_id = aluno and m.turma_id = turma and m.status = 'ativa'
  ) then
    raise exception 'Este aluno já está nesta turma.' using errcode = '23505';
  end if;

  if not public.e_admin() and exists (
    select 1 from public.matricula m
    join public.turma t on t.id = m.turma_id
    where m.aluno_id = aluno and m.status = 'ativa' and t.professor_id <> (select auth.uid())
  ) then
    raise exception 'Este aluno está com outro professor. Peça a troca a um admin.' using errcode = '42501';
  end if;

  update public.matricula
     set status = 'encerrada', fim = greatest(current_date, inicio)
   where aluno_id = aluno and status = 'ativa';

  insert into public.matricula (aluno_id, turma_id, modalidade)
  values (aluno, turma, modalidade_aluno)
  returning id into nova;

  update public.avaliacao_vitalidade set matricula_id = nova where aluno_id = aluno and matricula_id is null;
  update public.roda_performance set matricula_id = nova where aluno_id = aluno and matricula_id is null;

  return nova;
end;
$$;

revoke execute on function public.matricular_por_email(uuid, text, public.modalidade) from public, anon;
grant execute on function public.matricular_por_email(uuid, text, public.modalidade) to authenticated;

-- Nome do professor do aluno logado (sem expor o e-mail nem o resto do perfil).
create function public.meu_professor()
returns table (professor_nome text, turma_nome text, modalidade public.modalidade)
language sql
stable
security definer
set search_path = ''
as $$
  select p.nome, t.nome, m.modalidade
  from public.matricula m
  join public.turma t on t.id = m.turma_id
  join public.perfil p on p.id = t.professor_id
  where m.aluno_id = (select auth.uid()) and m.status = 'ativa'
  limit 1;
$$;

revoke execute on function public.meu_professor() from public, anon;
grant execute on function public.meu_professor() to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 6. Diagnóstico ligado à matrícula.
-- Aceite de termos e questionário de saúde continuam por aluno.
alter table public.avaliacao_vitalidade
  add column matricula_id uuid references public.matricula (id) on delete set null;
alter table public.roda_performance
  add column matricula_id uuid references public.matricula (id) on delete set null;

create index avaliacao_vitalidade_matricula on public.avaliacao_vitalidade (matricula_id);
create index roda_performance_matricula on public.roda_performance (matricula_id);

-- Ao gravar, liga automaticamente à matrícula ativa do aluno (se houver).
create function public.ligar_matricula_ativa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.matricula_id is null then
    select m.id into new.matricula_id
    from public.matricula m
    where m.aluno_id = new.aluno_id and m.status = 'ativa';
  elsif not exists (
    select 1 from public.matricula m where m.id = new.matricula_id and m.aluno_id = new.aluno_id
  ) then
    raise exception 'A matrícula não é deste aluno.';
  end if;
  return new;
end;
$$;

create trigger avaliacao_vitalidade_matricula
  before insert or update of matricula_id on public.avaliacao_vitalidade
  for each row execute function public.ligar_matricula_ativa();

create trigger roda_performance_matricula
  before insert or update of matricula_id on public.roda_performance
  for each row execute function public.ligar_matricula_ativa();

-- ─────────────────────────────────────────────────────────────
-- 7. Regras de acesso refeitas: professor vê só os próprios alunos.

drop policy "ler o próprio perfil ou ser equipe" on public.perfil;
create policy "ler o próprio perfil, dos próprios alunos ou ser admin"
  on public.perfil for select to authenticated
  using (public.pode_ver_aluno(id));
-- O admin continua vendo todos os perfis (para escolher o professor de uma turma).

drop policy "aluno lê o próprio aceite, equipe lê todos" on public.aceite_termos;
create policy "aluno lê o próprio aceite, professor os dos seus alunos"
  on public.aceite_termos for select to authenticated
  using (public.pode_ver_aluno(aluno_id));

drop policy "aluno lê o próprio questionário, equipe lê todos" on public.questionario_saude;
create policy "aluno e professor leem o questionário"
  on public.questionario_saude for select to authenticated
  using (public.pode_ver_aluno(aluno_id));

drop policy "equipe libera o treino" on public.questionario_saude;
create policy "professor libera o treino dos seus alunos"
  on public.questionario_saude for update to authenticated
  using (public.e_equipe() and public.pode_ver_aluno(aluno_id))
  with check (public.e_equipe() and public.pode_ver_aluno(aluno_id));

drop policy "aluno lê as próprias avaliações, equipe lê todas" on public.avaliacao_vitalidade;
create policy "aluno e professor leem as avaliações"
  on public.avaliacao_vitalidade for select to authenticated
  using (public.pode_ver_aluno(aluno_id));

drop policy "aluno lê as próprias rodas, equipe lê todas" on public.roda_performance;
create policy "aluno lê as próprias rodas, professor as dos seus alunos"
  on public.roda_performance for select to authenticated
  using (public.pode_ver_aluno(aluno_id));
