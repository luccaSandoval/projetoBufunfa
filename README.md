# Bufunfa

Controle de finanças focado na fatura do cartão de crédito. Suba a fatura (PDF, CSV ou OFX),
revise os itens, categorize e descubra pra onde foi sua bufunfa.

- Interface 100% em português do Brasil, valores em R$
- Mobile-first
- O PDF da fatura **não é armazenado**: o texto é extraído no navegador e só os itens são salvos
- Extração de faturas feita por regras próprias (sem serviços pagos de IA)

## Stack

| Camada | Tecnologia |
| --- | --- |
| Framework | Next.js (App Router) + TypeScript |
| UI | Tailwind CSS + shadcn/ui + ícones Lucide |
| Banco / Auth | Supabase (Postgres, Auth e Row Level Security) |
| Importação | pdfjs-dist (PDF), PapaParse (CSV), parser OFX |
| Gráficos | Recharts |
| Deploy | Vercel |

## Rodando localmente

Pré-requisitos: Node.js 20+ e npm.

```bash
npm install
cp .env.example .env.local   # depois preencha as variáveis
npm run dev
```

Abra http://localhost:3000.

## Variáveis de ambiente

Veja `.env.example`. Resumo:

| Variável | Onde é usada | Observação |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | navegador + servidor | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | navegador + servidor | chave pública; os dados são protegidos pelo RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | **somente servidor** | nunca exponha no navegador |
| `NEXT_PUBLIC_SITE_URL` | navegador + servidor | URL do app (login com Google, e-mails) |

## Configurando o Supabase

1. Crie um projeto em https://supabase.com (região **South America (São Paulo)**).
2. Em **Project Settings → API Keys**, copie a URL, a chave `anon`/`publishable` e a `service_role`/`secret`
   para o `.env.local`.
3. Aplique as migrations da pasta `supabase/migrations`, em ordem:
   - **Pelo painel:** abra **SQL Editor → New query**, cole o conteúdo de cada arquivo `.sql` e clique em **Run**.
   - **Pela CLI** (opcional): `npx supabase link --project-ref <ref>` e depois `npx supabase db push`.
4. Em **Authentication → URL Configuration**, defina o **Site URL** (ex.: `http://localhost:3000`) e adicione
   `http://localhost:3000/auth/callback` em **Redirect URLs**.

### Modelo de dados

| Tabela | Para quê |
| --- | --- |
| `profiles` | perfil do usuário (criado automaticamente no cadastro) |
| `categories` | categorias com cor e ícone (as padrão são criadas no cadastro) |
| `cards` | cartões de crédito (fechamento, vencimento, cor) |
| `statements` | faturas: um registro por cartão + mês de referência |
| `installment_groups` | compras parceladas (agrupa as N parcelas) |
| `transactions` | **todos os lançamentos** (a "conta geral"): crédito, débito, Pix, dinheiro, boleto |
| `merchant_rules` | regras que aprendem: texto original → nome amigável e categoria |

Todas as tabelas têm **Row Level Security**: cada usuário só acessa os próprios dados.
Valores são guardados em **centavos** (`bigint`).

## Deploy na Vercel

O deploy é automático a cada `git push` na branch `main`.

1. Em https://vercel.com, entre com a conta do GitHub dona do repositório.
2. **Add New → Project** → importe `projetoBufunfa` (se ele não aparecer, clique em
   *Adjust GitHub App Permissions* e libere o repositório).
3. Framework: **Next.js** (detectado sozinho). Não altere os comandos de build.
4. Em **Environment Variables**, cadastre as mesmas variáveis do `.env.local`
   (`NEXT_PUBLIC_SITE_URL` = a URL do app na Vercel, ex.: `https://bufunfa.vercel.app`).
5. **Deploy**.
6. No Supabase, em **Authentication → URL Configuration**, adicione a URL da Vercel e
   `https://<sua-url>/auth/callback` em **Redirect URLs**.

Mudou uma variável de ambiente? Faça um **Redeploy** em *Deployments* para ela valer.

## Estrutura de pastas

```
src/
  app/
    (app)/            área logada: resumo, faturas, importar, cartões, categorias
    page.tsx          página inicial
  components/
    ui/               componentes shadcn/ui
    bufunfa/          componentes do app (layout, estados vazios, etc.)
  lib/                utilitários (dinheiro, datas, parsers, supabase)
supabase/
  migrations/         SQL versionado
```

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção |
| `npm run start` | roda o build de produção |
| `npm run lint` | ESLint |
