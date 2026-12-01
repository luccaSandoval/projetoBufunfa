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

> Esta seção é completada na etapa de banco de dados (migrations, RLS e login com Google).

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
