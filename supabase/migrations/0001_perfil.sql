-- Incremento 1 · Fundação
-- Tabela de perfil ligada à conta de login do Supabase, com regras de acesso por linha.

create type public.papel as enum ('aluno', 'treinador', 'admin');

create table public.perfil (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  nome text,
  papel public.papel not null default 'aluno',
  horario_lembrete time,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.perfil is 'Aluno, treinador ou administrador do Método T.A.P.I.';

-- Cria o perfil automaticamente quando uma conta é criada no Supabase Auth.
create function public.criar_perfil_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfil (id, email, nome)
  values (new.id, lower(new.email), new.raw_user_meta_data ->> 'nome');
  return new;
end;
$$;

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil_novo_usuario();

-- Mantém atualizado_em em dia.
create function public.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

create trigger perfil_atualizado_em
  before update on public.perfil
  for each row execute function public.tocar_atualizado_em();

-- Papel do usuário logado, para usar nas regras (security definer evita recursão no RLS).
create function public.papel_atual()
returns public.papel
language sql
stable
security definer
set search_path = ''
as $$
  select papel from public.perfil where id = (select auth.uid());
$$;

alter table public.perfil enable row level security;

-- Cada pessoa lê o próprio perfil; treinador e admin leem todos
-- (a partir do incremento 2, o treinador passa a ver só os alunos da sua turma).
create policy "ler o próprio perfil ou ser equipe"
  on public.perfil for select
  to authenticated
  using (id = (select auth.uid()) or public.papel_atual() in ('treinador', 'admin'));

-- Cada pessoa edita só o próprio nome e horário; o papel não muda por aqui.
create policy "editar o próprio perfil"
  on public.perfil for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and papel = public.papel_atual());

-- Admin pode alterar qualquer perfil (por exemplo, promover a treinador).
create policy "admin edita perfis"
  on public.perfil for update
  to authenticated
  using (public.papel_atual() = 'admin');
