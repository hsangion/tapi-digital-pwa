-- Dados de mentira no formato de antes da 0004 (rodar depois da 0003 e antes da 0004).
-- Reproduz a MS de hoje: Herbert admin, Michel professor, Claudia aluna com diagnóstico feito,
-- João professor (vai virar professor e aluno nos testes).

insert into auth.users (email, raw_user_meta_data) values
  ('herbert@teste.dev', '{"nome":"Herbert"}'),
  ('michel@teste.dev', '{"nome":"Michel"}'),
  ('claudia@teste.dev', '{"nome":"Claudia"}'),
  ('joao@teste.dev', '{"nome":"João"}');

-- Garante a ordem de criação (o Herbert é o primeiro admin).
update public.perfil set criado_em = now() - interval '3 days', papel = 'admin' where email = 'herbert@teste.dev';
update public.perfil set papel = 'professor' where email in ('michel@teste.dev', 'joao@teste.dev');

insert into public.turma (nome, professor_id, modalidade)
select 'Turma do Michel', id, 'virtual' from public.perfil where email = 'michel@teste.dev';

insert into public.matricula (aluno_id, turma_id, modalidade)
select p.id, t.id, 'virtual' from public.perfil p, public.turma t where p.email = 'claudia@teste.dev';

insert into public.aceite_termos (aluno_id, versao, aceita_termos, consente_dados_saude)
select id, '2026-12-rascunho-2', true, true from public.perfil where email = 'claudia@teste.dev';

insert into public.questionario_saude (aluno_id, respostas)
select id, array[false, false, true, false, false, false, false] from public.perfil where email = 'claudia@teste.dev';

insert into public.avaliacao_vitalidade (aluno_id, notas, concluida_em)
select id, array_fill(7::smallint, array[20]), now() from public.perfil where email = 'claudia@teste.dev';

insert into public.roda_performance (aluno_id, corpo, mente, emocoes, proposito)
select id, 3, 4, 2, 5 from public.perfil where email = 'claudia@teste.dev';
