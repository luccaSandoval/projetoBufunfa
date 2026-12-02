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

## Telas

- **Resumo**: total do mês e comparação com o mês anterior, gastos por categoria, total dos
  últimos 6 meses (Recharts), taxas escondidas (IOF, anuidade, juros), totais por cartão/forma
  e maiores gastos.
- **Lançamentos**: a conta geral, com todos os gastos de qualquer cartão ou forma de pagamento.
- **Faturas**: cada cartão mês a mês (aberta, futuras e anteriores), com datas de fechamento e
  vencimento, conferência com o total informado na fatura importada e detalhe por categoria.

- **Categorias**: cor, ícone e orçamento mensal opcional. Em **Minhas regras** ficam as regras
  de estabelecimento (renomear e categorizar sozinho), que podem ser aplicadas aos lançamentos antigos.
- **Situação do lançamento**: "não reconheço" ou "contestada com o banco"; o Resumo avisa até resolver.

As três usam o mesmo mês de referência (o mês da fatura, no crédito) e os mesmos filtros,
guardados na URL: busca por nome/nota, categoria, cartão ou forma de pagamento e faixa de valor.

## Importação de faturas

Tudo roda no navegador; o arquivo nunca é enviado ao servidor.

- **PDF** (com ou sem senha): o texto é extraído com pdfjs-dist e lido por regras genéricas
  ("DATA  DESCRIÇÃO  VALOR"), que funcionam em faturas de uma ou duas colunas, datas
  `12/11`, `12/11/2026` ou `12 NOV`, valores `1.234,56`, `-45,90`, `45,90 C` e
  lançamentos quebrados em duas linhas. PDF escaneado (imagem) não tem texto: use CSV/OFX.
- **CSV**: as colunas de data, descrição, valor e parcela são achadas pelo cabeçalho
  (ou pelo conteúdo, quando não há cabeçalho). Separador e codificação são detectados.
- **OFX**: versões SGML e XML.

Em todos os formatos: parcela `03/10` é separada da descrição, pagamentos da fatura
anterior e linhas de total são ignorados, estornos e taxas (IOF, anuidade, juros...) são
marcados, e a categoria é sugerida pelas regras do usuário e por um dicionário de lojas.
Na revisão, itens já lançados (mesmo cartão, valor e data ou parcela) vêm desmarcados e
as mudanças de nome/categoria viram regras (`merchant_rules`) para as próximas faturas.

### Extrato da conta corrente

Na mesma tela, o modo **Extrato da conta** importa PDF, CSV ou OFX do extrato bancário
(`src/lib/import/account.ts`). Só as **saídas** viram lançamentos, sem cartão e no mês da
data de cada um; a forma de pagamento vem da descrição (Pix, débito, boleto, saque, TED/DOC).
Ficam de fora: entradas (Pix recebido, salário), aplicações/resgates (cofrinhos, poupança,
CDB), pagamentos de fatura de cartão e linhas de saldo. Pix para o próprio titular vem
desmarcado, e duplicados são procurados nos lançamentos fora do cartão no mesmo período.

Código em `src/lib/import/`.

## App instalável (PWA)

O Bufunfa pode ser instalado na tela inicial do celular ou no computador (no Chrome/Edge do
Android: menu → **Instalar app**; no iPhone: Safari → Compartilhar → **Adicionar à Tela de Início**).

- `src/app/manifest.ts`: nome, cores, ícones (`public/icons/`) e atalhos do app.
- `public/sw.js`: service worker. Guarda em cache só arquivos estáticos (JS/CSS, ícones);
  páginas e dados financeiros sempre vêm do servidor. Sem internet, mostra `public/offline.html`.
- O service worker só é registrado no build de produção (`npm run build` e `npm run start`),
  para não atrapalhar o `npm run dev`. Ao mudar o `sw.js`, troque a `VERSION` para limpar o cache antigo.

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
