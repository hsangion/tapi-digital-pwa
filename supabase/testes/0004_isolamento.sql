-- Testes do incremento A (rodar depois de 0004_dados_antes.sql e da migração 0004).
-- Cria uma segunda academia de mentira e confere que ninguém de uma vê dados da outra,
-- que as regras da 0003 continuam valendo dentro de cada academia e que papéis múltiplos funcionam.
-- Para no primeiro erro (psql -v ON_ERROR_STOP=1).

-- ── Ferramentas de teste ───────────────────────────────────────
create schema teste;
grant usage on schema teste to authenticated;

create function teste.id(e text) returns uuid language sql stable security definer set search_path = '' as $$
  select id from auth.users where email = e;
$$;

create function teste.academia(s text) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.academia where slug = s;
$$;

create function teste.esperar(condicao boolean, mensagem text) returns void language plpgsql as $$
begin
  if condicao is not true then raise exception 'FALHOU: %', mensagem; end if;
  raise notice 'ok: %', mensagem;
end;
$$;

-- Executa o comando e exige que ele falhe (por regra de acesso ou gatilho).
create function teste.deve_falhar(comando text, mensagem text) returns void language plpgsql as $$
begin
  begin
    execute comando;
  exception when others then
    raise notice 'ok: % (%)', mensagem, sqlerrm;
    return;
  end;
  raise exception 'FALHOU (deveria ter sido bloqueado): %', mensagem;
end;
$$;

-- Executa e exige que não altere nenhuma linha (regra de acesso esconde a linha).
create function teste.nao_altera(comando text, mensagem text) returns void language plpgsql as $$
declare n bigint;
begin
  execute comando;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU (alterou % linhas): %', n, mensagem; end if;
  raise notice 'ok: %', mensagem;
end;
$$;

grant execute on all functions in schema teste to authenticated;

create function teste.logar(e text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', teste.id(e)::text, false);
$$;

-- ── 1. Migração dos dados existentes ───────────────────────────
select teste.esperar((select count(*) = 1 from public.academia where slug = 'ms'), 'academia MS criada');
select teste.esperar(
  (select perfil_id = teste.id('herbert@teste.dev') from public.dono_plataforma), 'Herbert é o dono da plataforma');
select teste.esperar((select count(*) = 4 from public.membro_academia), 'um papel por pessoa copiado para a MS');
select teste.esperar(
  (select count(*) = 0 from public.turma where metodo_id is null), 'turma existente aponta para o T.A.P.I.');
select teste.esperar(
  (select bool_and(academia_id is not null) from (
     select academia_id from public.turma union all select academia_id from public.matricula
     union all select academia_id from public.aceite_termos union all select academia_id from public.questionario_saude
     union all select academia_id from public.avaliacao_vitalidade union all select academia_id from public.roda_performance) x),
  'todas as linhas existentes ganharam academia');
select teste.esperar(
  (select count(*) = 5 from public.evento where origem = 'importacao'), 'histórico importado para a linha do tempo');

-- ── 2. Segunda academia (B) com pessoas criadas pelo app (app_metadata) ──
insert into public.academia (slug, nome) values ('outra', 'Academia de Teste B');
insert into public.academia_metodo (academia_id, metodo_id)
select a.id, m.id from public.academia a, public.metodo m where a.slug = 'outra' and m.slug = 'tapi';

insert into auth.users (email, raw_user_meta_data, raw_app_meta_data)
select e, jsonb_build_object('nome', n), jsonb_build_object('academia_id', a.id, 'papeis', p::jsonb)
from public.academia a,
  (values ('admin_b@teste.dev', 'Admin B', '["admin"]'),
          ('prof_b@teste.dev', 'Prof B', '["professor"]'),
          ('aluno_b@teste.dev', 'Aluno B', '[]'),
          ('hacker@teste.dev', 'Hacker', '["dono", "aluno"]')) as v(e, n, p)
where a.slug = 'outra';

-- Conta sem app_metadata (ex.: criada pelo painel do Supabase) vira aluna da MS.
insert into auth.users (email, raw_user_meta_data) values ('nova@teste.dev', '{"nome":"Nova"}');

select teste.esperar(
  (select array_agg(papel order by papel) = array['aluno']::public.papel[] from public.membro_academia
    where perfil_id = teste.id('aluno_b@teste.dev')), 'sem papéis informados, a conta nova é aluna');
select teste.esperar(
  (select array_agg(papel) = array['aluno']::public.papel[] from public.membro_academia
    where perfil_id = teste.id('hacker@teste.dev')), 'papel inválido em app_metadata é ignorado');
select teste.esperar(
  (select a.slug = 'ms' from public.membro_academia m join public.academia a on a.id = m.academia_id
    where perfil_id = teste.id('nova@teste.dev')), 'conta sem academia informada entra na MS como aluna');
select teste.esperar(
  (select papel = 'admin' from public.perfil where email = 'admin_b@teste.dev'), 'perfil.papel acompanha o papel principal');

insert into public.turma (nome, professor_id, modalidade, academia_id, metodo_id)
select 'Turma B', teste.id('prof_b@teste.dev'), 'presencial', a.id, null from public.academia a where a.slug = 'outra';
insert into public.matricula (aluno_id, turma_id, modalidade)
select teste.id('aluno_b@teste.dev'), t.id, 'presencial' from public.turma t where t.nome = 'Turma B';

-- ── 3. Aluna da MS ─────────────────────────────────────────────
select teste.logar('claudia@teste.dev');
set role authenticated;
select teste.esperar((select count(*) = 1 from public.perfil), 'Claudia vê só o próprio perfil');
select teste.esperar((select count(*) = 1 from public.academia), 'Claudia vê só a MS');
select teste.esperar((select count(*) = 1 from public.turma), 'Claudia vê só a própria turma');
select teste.esperar((select count(*) = 1 from public.avaliacao_vitalidade), 'Claudia vê a própria Vitalidade');
select teste.esperar((select count(*) = 5 from public.evento), 'Claudia vê a própria linha do tempo');
select teste.esperar((select professor_nome = 'Michel' and metodo_nome = 'T.A.P.I.' from public.meu_professor()),
  'meu_professor devolve professor e método');
select teste.esperar((select count(*) = 1 from public.membro_academia), 'Claudia vê só os próprios papéis');
select teste.deve_falhar($$ insert into public.membro_academia (academia_id, perfil_id, papel)
  values (teste.academia('ms'), auth.uid(), 'admin') $$, 'aluna não se dá papel de admin');
select teste.nao_altera($$ update public.questionario_saude set liberado_em = now(), liberado_por = auth.uid() $$,
  'aluna não libera o próprio treino');
select teste.deve_falhar($$ update public.perfil set papel = 'admin' where id = auth.uid() $$,
  'aluna não muda o próprio papel pelo perfil');
select teste.deve_falhar($$ insert into public.aceite_termos (aluno_id, academia_id, versao, aceita_termos, consente_dados_saude)
  values (auth.uid(), teste.academia('outra'), 'x', true, true) $$,
  'aluna não grava dados numa academia de que não faz parte');
-- Nova Roda (mês 1): academia e matrícula preenchidas sozinhas.
insert into public.roda_performance (aluno_id, mes_jornada, corpo, mente, emocoes, proposito)
values (auth.uid(), 1, 4, 4, 3, 5);
select teste.esperar(
  (select academia_id is not null and matricula_id is not null from public.roda_performance where mes_jornada = 1),
  'gatilho preenche academia e matrícula da Roda');
select teste.esperar(
  (select origem = 'aluno' from public.evento where tipo = 'roda_registrada' and origem <> 'importacao'),
  'evento da Roda gravado com origem aluno');
select teste.deve_falhar($$ insert into public.evento (academia_id, tipo, origem) values (teste.academia('ms'), 'falso', 'sistema') $$,
  'ninguém grava na linha do tempo direto');
reset role;

-- ── 4. Professor da MS ─────────────────────────────────────────
select teste.logar('michel@teste.dev');
set role authenticated;
select teste.esperar((select count(*) = 2 from public.perfil), 'Michel vê o próprio perfil e o da Claudia');
select teste.esperar((select count(*) = 1 from public.turma), 'Michel vê só a própria turma');
select teste.esperar((select count(*) = 2 from public.roda_performance), 'Michel vê as Rodas da Claudia');
select teste.esperar((select count(*) = 0 from public.academia where slug = 'outra'), 'Michel não vê a academia B');
select teste.esperar((select count(*) = 0 from public.matricula m join public.turma t on t.id = m.turma_id where t.nome = 'Turma B'),
  'Michel não vê matrículas da academia B');
select teste.deve_falhar($$ select public.matricular_por_email(
    (select id from public.turma limit 1), 'aluno_b@teste.dev', 'virtual') $$,
  'Michel não matricula aluno de outra academia');
select teste.deve_falhar($$ select public.matricular_por_email(
    (select id from public.turma limit 1), 'joao@teste.dev', 'virtual') $$,
  'professor não matricula colega que não é aluno');
-- Michel cria turma sem informar academia: vai para a MS, com o T.A.P.I.
insert into public.turma (nome, professor_id, modalidade, metodo_id)
select 'Turma nova do Michel', auth.uid(), 'hibrido', id from public.metodo where slug = 'tapi';
select teste.esperar(
  (select a.slug = 'ms' from public.turma t join public.academia a on a.id = t.academia_id where t.nome = 'Turma nova do Michel'),
  'turma sem academia informada vai para a academia do professor');
select teste.deve_falhar($$ insert into public.turma (nome, professor_id, modalidade, academia_id)
  values ('Invasora', auth.uid(), 'virtual', teste.academia('outra')) $$,
  'Michel não cria turma na academia B');
update public.questionario_saude set liberado_em = now(), liberado_por = auth.uid();
select teste.esperar((select count(*) = 1 from public.evento where tipo = 'treino_liberado' and origem = 'professor'),
  'professor libera o treino e o evento registra');
select teste.deve_falhar($$ update public.questionario_saude set respostas = array[false,false,false,false,false,false,false] $$,
  'professor não altera as respostas do questionário');
reset role;

-- ── 5. Admin da MS dá papel de aluno ao João e o matricula na turma do Michel ──
select teste.logar('herbert@teste.dev');
set role authenticated;
select teste.esperar((select count(*) = 1 from public.academia where slug = 'outra'),
  'dono da plataforma enxerga a academia B (suporte)');
select public.matricular_por_email(
  (select id from public.turma where nome = 'Turma do Michel'), 'joao@teste.dev', 'virtual');
select teste.esperar(
  (select count(*) = 2 from public.membro_academia where perfil_id = teste.id('joao@teste.dev') and ativo),
  'João é professor e aluno na MS');
select teste.esperar((select papel = 'professor' from public.perfil where email = 'joao@teste.dev'),
  'perfil.papel do João continua professor');
select teste.deve_falhar($$ update public.membro_academia set ativo = false
  where perfil_id = auth.uid() and papel = 'admin' $$, 'admin não tira o próprio admin');
select teste.deve_falhar($$ delete from public.membro_academia where perfil_id = teste.id('michel@teste.dev') $$,
  'papel não é apagado, só desligado');
select teste.deve_falhar($$ update public.membro_academia set ativo = false
  where perfil_id = teste.id('michel@teste.dev') and papel = 'professor' $$,
  'professor com turmas ativas não perde o papel');
reset role;

-- ── 6. Professor que também é aluno ────────────────────────────
select teste.logar('joao@teste.dev');
set role authenticated;
insert into public.aceite_termos (aluno_id, versao, aceita_termos, consente_dados_saude)
values (auth.uid(), '2026-12-rascunho-2', true, true);
insert into public.questionario_saude (aluno_id, respostas) values (auth.uid(), array[true,false,false,false,false,false,false]);
select teste.nao_altera($$ update public.questionario_saude set liberado_em = now(), liberado_por = auth.uid()
  where aluno_id = auth.uid() $$, 'professor-aluno não libera o próprio treino');
select teste.esperar((select count(*) = 0 from public.avaliacao_vitalidade where aluno_id = teste.id('claudia@teste.dev')),
  'João (colega) não vê a jornada da Claudia');
reset role;

select teste.logar('michel@teste.dev');
set role authenticated;
select teste.esperar((select count(*) = 1 from public.questionario_saude where aluno_id = teste.id('joao@teste.dev')),
  'Michel vê a jornada do João, aluno da turma dele');
reset role;

-- ── 7. Academia B ──────────────────────────────────────────────
select teste.logar('admin_b@teste.dev');
set role authenticated;
select teste.esperar((select count(*) = 1 from public.academia), 'admin B vê só a academia B');
select teste.esperar((select count(*) = 4 from public.perfil), 'admin B vê só as 4 pessoas da academia B');
select teste.esperar((select count(*) = 0 from public.perfil where email like 'claudia%'), 'admin B não vê a Claudia');
select teste.esperar((select count(*) = 0 from public.avaliacao_vitalidade), 'admin B não vê avaliações da MS');
select teste.esperar((select count(*) = 0 from public.evento where academia_id <> (select id from public.academia)),
  'admin B não vê eventos da MS');
select teste.esperar((select count(*) = 1 from public.turma), 'admin B vê só a Turma B');
select teste.deve_falhar($$ select public.matricular_por_email(
    (select id from public.turma limit 1), 'claudia@teste.dev', 'virtual') $$,
  'admin B não matricula a Claudia (nem descobre que ela existe)');
select teste.deve_falhar($$ insert into public.membro_academia (academia_id, perfil_id, papel)
  values (teste.academia('ms'), teste.id('claudia@teste.dev'), 'aluno') $$,
  'admin B não dá papel na MS');
select teste.nao_altera($$ update public.turma set nome = 'hack' where nome = 'Turma do Michel' $$,
  'admin B não edita turma da MS');
reset role;

select teste.logar('aluno_b@teste.dev');
set role authenticated;
select teste.esperar((select count(*) = 0 from public.metodo where academia_id is not null), 'aluno B vê só métodos do catálogo');
select teste.esperar((select count(*) = 1 from public.perfil), 'aluno B vê só o próprio perfil');
reset role;

-- ── 8. Uma matrícula ativa por aluno em cada academia ──────────
-- A Claudia entra também na academia B (papel de aluna dado pelo dono) e é matriculada lá.
insert into public.membro_academia (academia_id, perfil_id, papel)
select id, teste.id('claudia@teste.dev'), 'aluno' from public.academia where slug = 'outra';
insert into public.matricula (aluno_id, turma_id, modalidade)
select teste.id('claudia@teste.dev'), id, 'presencial' from public.turma where nome = 'Turma B';
select teste.esperar((select count(*) = 2 from public.matricula where aluno_id = teste.id('claudia@teste.dev') and status = 'ativa'),
  'Claudia tem uma matrícula ativa em cada academia');
select teste.deve_falhar($$ insert into public.matricula (aluno_id, turma_id, modalidade)
  select teste.id('claudia@teste.dev'), id, 'virtual' from public.turma where nome = 'Turma nova do Michel' $$,
  'segunda matrícula ativa na mesma academia é bloqueada');

select teste.logar('prof_b@teste.dev');
set role authenticated;
select teste.esperar((select count(*) = 0 from public.avaliacao_vitalidade), 'professor B não vê o diagnóstico da Claudia feito na MS');
select teste.esperar((select count(*) = 1 from public.perfil where email = 'claudia@teste.dev'), 'professor B vê o perfil da aluna dele');
reset role;

select teste.logar('michel@teste.dev');
set role authenticated;
select teste.esperar((select count(*) = 0 from public.matricula m join public.turma t on t.id = m.turma_id where t.nome = 'Turma B'),
  'Michel não vê a matrícula da Claudia na academia B');
reset role;

select 'TODOS OS TESTES PASSARAM' as resultado;
