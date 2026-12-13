# Método T.A.P.I. · PWA

PWA do Método T.A.P.I. (Treinamento de Alta Performance Integral), da Academia
Movimento e Saúde Integrada. Jornada de 90 dias pelo Protocolo 4D, cobrindo os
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

## Como rodar

1. Instale o Node.js 20 ou mais novo e rode `npm install`.
2. Crie um projeto no [Supabase](https://supabase.com) (região São Paulo).
3. Em **SQL Editor**, rode o conteúdo de `supabase/migrations/0001_perfil.sql`.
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
  preencha o nome e mude o papel para `admin` ou `treinador`.
- O envio de e-mails do Supabase gratuito tem limite baixo por hora. Para o
  piloto, configure um SMTP próprio (por exemplo Resend ou Brevo) em
  **Authentication > Emails > SMTP Settings**.

## Publicar na Vercel

1. Importe o repositório na Vercel.
2. Em **Environment Variables**, crie `NEXT_PUBLIC_SUPABASE_URL` e
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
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
