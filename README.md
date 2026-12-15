# MS Digital · PWA

PWA da MS Digital, da Academia Movimento e Saúde Integrada: acompanhamento
digital de alunos virtuais, presenciais e híbridos. Usa o Método T.A.P.I.
(Treinamento de Alta Performance Integral). Jornada de 90 dias pelo Protocolo 4D, cobrindo os
quatro pilares: Corpo, Mente, Emoções e Propósito.

Stack: Next.js 16 (App Router, React, TypeScript, Tailwind CSS 4) + Supabase
(Postgres, Auth) + Vercel.

## Incremento 1 · Fundação (este código)

- Identidade visual da academia: preto, grafite, dourado MS, cinza e branco;
  cores dos pilares; Open Sans e Barlow Semi Condensed.
- Tela de abertura e **A1 · Acesso**: login sem senha, por link mágico ou
  código de 6 dígitos enviado ao mesmo e-mail.
- Rotas protegidas (`/hoje`, `/treino`, `/diario`, `/evolucao`, `/perfil`)
  com barra inferior fixa. Treino, Diário e Evolução são telas "em breve".
- Tabela `perfil` com papel (aluno, treinador, admin) e regras de acesso por
  linha (`supabase/migrations/0001_perfil.sql`).
- PWA instalável: manifesto, ícones e service worker (abre offline as telas
  já visitadas).

**Pronto quando:** o Herbert e o Michel entram e instalam o app no celular.

## Incremento P · Professores e turmas

- O app passa a se chamar **MS Digital** (nome instalado, abertura, acesso).
  T.A.P.I. continua como o nome do método dentro da jornada.
- O papel `treinador` passa a ser `professor`.
- **Turmas** (cada uma com um professor e uma modalidade) e **matrículas**
  (aluno + turma + modalidade virtual, presencial ou híbrida). Cada aluno tem
  no máximo uma matrícula ativa.
- Avaliação de Vitalidade e Roda da Performance ficam ligadas à matrícula.
- Regras de acesso: cada professor vê só os alunos das próprias turmas; o
  admin vê tudo. Um professor não tira aluno de outro professor (só o admin).
- Tela **Turmas** (T6) para professor e admin: criar turma, matricular aluno
  pelo e-mail, mudar modalidade e situação, liberar o treino de quem marcou
  risco no questionário de saúde. O aluno vê o professor e a turma no Perfil.
- Migração: `supabase/migrations/0003_professores_turmas.sql`.

Fica para depois: organização por professor parceiro (Fase 2), cadastrar aluno
novo pelo app (hoje o admin cria a conta no Supabase; depois a Hotmart cria).

## Tela Pessoas (admin)

Para administrar pelo celular, sem abrir o Supabase: o admin cadastra alunos,
professores e outros admins (a conta é criada sem enviar e-mail; a pessoa entra
pedindo o link com o próprio e-mail), troca papéis e, no cadastro de aluno,
já matricula numa turma. Na tela da turma, o admin troca o professor
responsável e qualquer professor arquiva ou reativa a própria turma.

Cadastrar exige a variável `SUPABASE_SECRET_KEY` na Vercel (passo único, veja
`.env.example`). Trocar papéis funciona sem ela.

## Incremento 4 · Jornada: Diário, check-ins e práticas

- **Hoje (A4):** semana da jornada e etapa do método ("Semana 3 de 13 · Direção"),
  com os cartões do dia (treino em breve, Diário, check-in rápido, prática
  sugerida e check-in semanal), cada um feito ou pendente.
- **Diário (A6):** as perguntas do método em sequência e um campo livre; um por
  dia, editável até a meia-noite da academia; histórico por data e dias seguidos.
- **Check-in rápido (A7):** corpo, mente e emoções de 1 a 5 e o ajuste do momento.
- **Check-in semanal (A10):** o aluno envia; o professor responde na tela Turmas.
- **Práticas (A8):** biblioteca por pilar, liberada conforme a semana, com
  "feita hoje" e reflexão curta.
- **Tela Método:** etapas, perguntas e práticas editáveis pelo celular. Editam o
  admin da academia autora (MS, para o T.A.P.I.) e quem ele convidar.
- Tudo entra na linha do tempo (`evento`), sem copiar o texto do Diário.
- Migração: `supabase/migrations/0005_jornada_diario_checkins.sql`.
  Testes: `supabase/testes/0005_jornada.sql`.

## Como rodar

1. Instale o Node.js 20 ou mais novo e rode `npm install`.
2. Crie um projeto no [Supabase](https://supabase.com) (região São Paulo).
3. Em **SQL Editor**, rode, na ordem, os arquivos de `supabase/migrations/`
   (`0001`, `0002`, `0003`).
4. Copie `.env.example` para `.env.local` e preencha com a URL e a chave
   publicável (**Project Settings > API Keys**). A chave secreta nunca vai
   para o código do navegador.
5. `npm run dev` e abra http://localhost:3000.

## Configuração do login no Supabase

- **Authentication > Sign In / Providers > Email:** deixe ativado e desligue
  "Allow new users to sign up". No piloto só entra quem já foi cadastrado
  (a partir do incremento 2, a Hotmart cadastra pelo webhook).
- **Authentication > URL Configuration:** em *Site URL*, coloque o endereço
  publicado (por exemplo `https://app.seudominio.com.br`) e, em *Redirect URLs*,
  adicione `http://localhost:3000/**` e `https://*-SEU-TIME.vercel.app/**`.
- **Authentication > Emails > Magic Link:** use o modelo abaixo, que traz o
  link e o código. O código é importante no iPhone: com o app instalado, o link
  abre no Safari, fora do app, e o aluno entra digitando o código.

```html
<h2>Seu acesso à MS Digital</h2>
<p>Toque no botão para entrar:</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/hoje">Entrar no app</a></p>
<p>Ou digite este código no app: <strong>{{ .Token }}</strong></p>
<p>Se você não pediu este acesso, ignore este e-mail.</p>
```

Assunto sugerido: **Seu acesso à MS Digital**. Em **SMTP Settings**, use
**MS Digital** como *Sender name*.

- **Cadastrar o Herbert e o Michel:** em **Authentication > Users > Add user >
  Send invitation**, ou crie o usuário e depois, no **Table Editor > perfil**,
  preencha o nome e mude o papel para `admin` ou `professor`.
- O envio de e-mails do Supabase gratuito tem limite baixo por hora. Para o
  piloto, configure um SMTP próprio (por exemplo Resend ou Brevo) em
  **Authentication > Emails > SMTP Settings**.

## Publicar na Vercel

1. Importe o repositório na Vercel.
2. Em **Environment Variables**, crie `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY` (esta última
   só no servidor, para a tela Pessoas).
3. Depois de registrar o domínio do T.A.P.I., adicione-o em **Domains** e
   atualize a *Site URL* do Supabase.

## Instalar no celular

- **Android (Chrome):** menu > Instalar app.
- **iPhone (Safari):** Compartilhar > Adicionar à Tela de Início.

## Pendências desta fundação

- Logo oficial em `public/brand/` (PNG de 388 px). Para ícones mais nítidos,
  trocar por uma versão em alta resolução ou vetorial e rodar
  `node scripts/gerar-icones.mjs`.
- Cores dos pilares a validar com o Michel (`src/app/globals.css`).
- Domínio do T.A.P.I. a registrar.
