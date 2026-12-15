-- Simula o mínimo do Supabase num Postgres 16 local, para testar as migrações.
-- NÃO rode isto no Supabase de verdade.
--
-- Uso (banco vazio):
--   psql -v ON_ERROR_STOP=1 -f supabase/testes/00_supabase_simulado.sql
--   psql -v ON_ERROR_STOP=1 -f supabase/migrations/0001_perfil.sql   (e as seguintes)
--   psql -v ON_ERROR_STOP=1 -f supabase/testes/0004_isolamento.sql

-- Papéis do Supabase (são do servidor inteiro: só cria se ainda não existem).
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end;
$$;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  raw_user_meta_data jsonb not null default '{}',
  raw_app_meta_data jsonb not null default '{}'
);

-- Como no Supabase, auth.uid() lê o "sub" do token (request.jwt.claims, vindo da API)
-- ou de request.jwt.claim.sub (usado pelos testes em SQL).
create function auth.uid() returns uuid language sql stable as $$
  select nullif(coalesce(
    current_setting('request.jwt.claim.sub', true),
    current_setting('request.jwt.claims', true)::jsonb ->> 'sub'
  ), '')::uuid;
$$;

grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
