-- Testes do incremento 4 (rodar depois de 0004_isolamento.sql e da migração 0005).
-- Diário, check-ins, práticas, conteúdo do método editável e linha do tempo.
-- Usa as pessoas e as duas academias criadas pelos testes da 0004.
-- Para no primeiro erro (psql -v ON_ERROR_STOP=1).

create function teste.metodo_tapi() returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.metodo where slug = 'tapi' and academia_id is null;
$$;
create function teste.pratica(titulo_alvo text) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.pratica where titulo = titulo_alvo;
$$;
grant execute on all functions in schema teste to authenticated;

-- ── 1. Conteúdo inicial ────────────────────────────────────────
select teste.esperar((select count(*) = 4 from public.metodo_etapa where metodo_id = teste.metodo_tapi()),
  'T.A.P.I. tem as 4 etapas do Protocolo 4D');
select teste.esperar((select count(*) = 3 from public.metodo_instrumento where metodo_id = teste.metodo_tapi()),
  'T.A.P.I. tem Diário, check-in rápido e check-in semanal');
select teste.esperar(
  (select jsonb_array_length(conteudo -> 'perguntas') = 7 from public.metodo_instrumento
    where metodo_id = teste.metodo_tapi() and tipo = 'diario'), 'Diário com as 7 perguntas do e-book');
select teste.esperar((select count(*) = 10 and bool_and(provisorio) from public.pratica), '10 práticas provisórias');
select teste.esperar(
  (select a.slug = 'ms' from public.metodo m join public.academia a on a.id = m.academia_autora_id where m.id = teste.metodo_tapi()),
  'a MS é a academia autora do T.A.P.I.');

-- ── 2. Jornada e Diário da Claudia (aluna da MS) ───────────────
-- Matrícula começou há 15 dias: semana 3, etapa Direção.
update public.matricula set inicio = current_date - 15
where aluno_id = teste.id('claudia@teste.dev') and academia_id = teste.academia('ms') and status = 'ativa';

select teste.logar('claudia@teste.dev');
set role authenticated;
select teste.esperar(
  (select semana = 3 and metodo_id = teste.metodo_tapi() and matricula_id is not null
    from public.jornada_do_aluno(auth.uid(), teste.academia('ms'))), 'jornada da Claudia: semana 3 do T.A.P.I.');
select teste.esperar(
  (select metodo_id is null from public.jornada_do_aluno(auth.uid(), teste.academia('outra'))),
  'na academia B a turma não tem método');
select teste.esperar((select count(*) = 10 from public.pratica), 'aluna vê as práticas do método');

insert into public.diario (aluno_id, academia_id, dia, respostas, anotacoes)
values (auth.uid(), teste.academia('ms'), '2020-01-01',
  '[{"chave":"sentimento","pergunta":"Como estou me sentindo hoje?","resposta":"Animada"}]', 'nota');
select teste.esperar(
  (select dia = public.hoje_na_academia(academia_id) and matricula_id is not null from public.diario),
  'o Diário fica sempre no dia de hoje e ligado à matrícula');
select teste.deve_falhar($$ insert into public.diario (aluno_id, academia_id, respostas)
  values (auth.uid(), teste.academia('ms'), '[]') $$, 'um Diário por dia');
update public.diario set anotacoes = 'nota editada';
select teste.esperar((select anotacoes = 'nota editada' from public.diario), 'aluna edita o Diário de hoje');
select teste.deve_falhar($$ update public.diario set dia = '2020-01-01' $$, 'aluna não muda o dia do Diário');
select teste.deve_falhar($$ delete from public.diario $$, 'aluna não apaga o Diário');

insert into public.checkin_rapido (aluno_id, academia_id, corpo, mente, emocoes, ajuste)
values (auth.uid(), teste.academia('ms'), 4, 3, 2, 'Respirar antes da reunião');
insert into public.checkin_rapido (aluno_id, academia_id, corpo, mente, emocoes)
values (auth.uid(), teste.academia('ms'), 5, 4, 4);
select teste.esperar((select count(*) = 2 from public.checkin_rapido), 'vários check-ins rápidos no mesmo dia');
select teste.deve_falhar($$ insert into public.checkin_rapido (aluno_id, academia_id, corpo, mente, emocoes)
  values (auth.uid(), teste.academia('ms'), 6, 3, 3) $$, 'escala vai de 1 a 5');

insert into public.checkin_semanal (aluno_id, academia_id, semana, respostas, nota)
values (auth.uid(), teste.academia('ms'), 99, '[{"chave":"funcionou","pergunta":"O que funcionou?","resposta":"Treinei 3x"}]', 8);
select teste.esperar((select semana = 3 from public.checkin_semanal), 'check-in semanal fica na semana atual da jornada');
select teste.deve_falhar($$ insert into public.checkin_semanal (aluno_id, academia_id, respostas, nota)
  values (auth.uid(), teste.academia('ms'), '[]', 5) $$, 'um check-in semanal por semana');
select teste.deve_falhar($$ insert into public.checkin_semanal (aluno_id, academia_id, respostas, nota, resposta)
  values (auth.uid(), teste.academia('outra'), '[]', 5, 'eu mesma respondo') $$, 'aluna não escreve a resposta do professor');
select teste.deve_falhar($$ update public.checkin_semanal set resposta = 'eu mesma' $$, 'aluna não edita a resposta');
update public.checkin_semanal set nota = 9;
select teste.esperar((select nota = 9 from public.checkin_semanal), 'aluna corrige o check-in ainda sem resposta');
select teste.deve_falhar($$ select public.responder_checkin_semanal((select id from public.checkin_semanal), 'oi') $$,
  'aluna não responde o próprio check-in');

insert into public.pratica_feita (aluno_id, academia_id, pratica_id, reflexao)
values (auth.uid(), teste.academia('ms'), teste.pratica('Respiração 6-3-6'), 'Me acalmou');
select teste.deve_falhar($$ insert into public.pratica_feita (aluno_id, academia_id, pratica_id)
  values (auth.uid(), teste.academia('ms'), teste.pratica('Respiração 6-3-6')) $$, 'mesma prática uma vez por dia');
update public.pratica_feita set reflexao = 'Me acalmou muito';
select teste.esperar((select reflexao = 'Me acalmou muito' from public.pratica_feita), 'aluna muda a reflexão no mesmo dia');

select teste.nao_altera($$ update public.pratica set titulo = 'hack' $$, 'aluna não edita práticas');
select teste.nao_altera($$ update public.metodo_instrumento set nome = 'hack' $$, 'aluna não edita o Diário do método');
select teste.deve_falhar($$ insert into public.metodo_editor (metodo_id, perfil_id, criado_por)
  values (teste.metodo_tapi(), auth.uid(), auth.uid()) $$, 'aluna não se torna editora do método');

-- Diário escrito para outra pessoa é bloqueado.
select teste.deve_falhar($$ insert into public.diario (aluno_id, academia_id, respostas)
  values (teste.id('joao@teste.dev'), teste.academia('ms'), '[]') $$, 'ninguém escreve o Diário de outra pessoa');
reset role;

select teste.esperar(
  (select count(*) = 5 from public.evento
    where aluno_id = teste.id('claudia@teste.dev')
      and tipo in ('diario_preenchido', 'checkin_rapido', 'checkin_semanal_enviado', 'pratica_concluida')),
  'Diário, check-ins e prática entram na linha do tempo');
select teste.esperar(
  (select not (dados ? 'anotacoes') and (dados ->> 'respondidas')::int = 1 from public.evento where tipo = 'diario_preenchido'),
  'a linha do tempo não copia o texto do Diário');

-- ── 3. Professor e outras pessoas ──────────────────────────────
select teste.logar('michel@teste.dev');
set role authenticated;
select teste.esperar((select count(*) = 1 from public.diario), 'Michel lê o Diário da aluna dele');
select teste.esperar((select count(*) = 2 from public.checkin_rapido), 'Michel vê os check-ins rápidos dela');
select teste.esperar(
  (select semana = 3 from public.jornada_do_aluno(teste.id('claudia@teste.dev'), teste.academia('ms'))),
  'Michel vê a semana da jornada da aluna');
select teste.nao_altera($$ update public.diario set anotacoes = 'hack' $$, 'professor não edita o Diário');
select public.responder_checkin_semanal((select id from public.checkin_semanal), 'Ótima semana! Vamos manter.');
select teste.esperar((select resposta is not null and respondido_em is not null from public.checkin_semanal),
  'Michel responde o check-in semanal');
select teste.deve_falhar($$ select public.responder_checkin_semanal((select id from public.checkin_semanal), '') $$,
  'resposta vazia é recusada');
select teste.nao_altera($$ update public.pratica set titulo = 'hack' $$, 'professor sem convite não edita o método');
reset role;

select teste.logar('claudia@teste.dev');
set role authenticated;
select teste.nao_altera($$ update public.checkin_semanal set nota = 1 $$, 'aluna não muda o check-in depois de respondido');
reset role;

select teste.esperar(
  (select count(*) = 1 from public.evento where tipo = 'checkin_semanal_respondido' and origem = 'professor'),
  'resposta do professor entra na linha do tempo');

select teste.logar('prof_b@teste.dev');
set role authenticated;
select teste.esperar((select count(*) = 0 from public.diario), 'professor B não lê o Diário da Claudia na MS');
select teste.esperar((select count(*) = 0 from public.jornada_do_aluno(teste.id('claudia@teste.dev'), teste.academia('ms'))),
  'professor B não vê a jornada da Claudia na MS');
select teste.deve_falhar($$ select public.responder_checkin_semanal((select min(id) from public.checkin_semanal), 'oi') $$,
  'professor B não responde check-in da MS');
reset role;

select teste.logar('admin_b@teste.dev');
set role authenticated;
select teste.esperar((select count(*) = 0 from public.diario), 'admin B não lê o Diário da MS');
select teste.nao_altera($$ update public.pratica set titulo = 'hack' $$, 'admin B não edita o T.A.P.I.');
select teste.esperar((select count(*) = 10 from public.pratica), 'academia B (com T.A.P.I. liberado) vê as práticas');
reset role;

-- ── 4. Quem edita o conteúdo do método ─────────────────────────
select teste.logar('herbert@teste.dev');
set role authenticated;
update public.pratica set provisorio = false where titulo = 'Respiração 6-3-6';
select teste.esperar((select not provisorio and atualizado_por = auth.uid() from public.pratica where titulo = 'Respiração 6-3-6'),
  'Herbert (admin da MS) edita uma prática e fica como autor');
insert into public.metodo_editor (metodo_id, perfil_id, criado_por)
values (teste.metodo_tapi(), teste.id('michel@teste.dev'), auth.uid());
select teste.deve_falhar($$ update public.pratica set metodo_id = gen_random_uuid() $$, 'prática não troca de método');
reset role;

select teste.logar('michel@teste.dev');
set role authenticated;
update public.metodo_instrumento set conteudo = jsonb_set(conteudo, '{nota}', '"Nota da semana (0 a 10)"')
where tipo = 'checkin_semanal';
select teste.esperar((select conteudo ->> 'nota' = 'Nota da semana (0 a 10)' from public.metodo_instrumento where tipo = 'checkin_semanal'),
  'Michel, convidado como editor, muda o texto do check-in semanal');
update public.metodo_etapa set semana_fim = 3 where ordem = 1;
select teste.nao_altera($$ delete from public.metodo_editor $$, 'editor convidado não remove editores');
select teste.deve_falhar($$ delete from public.pratica $$, 'prática não se apaga, só se arquiva');
reset role;

select 'TODOS OS TESTES DO INCREMENTO 4 PASSARAM' as resultado;
