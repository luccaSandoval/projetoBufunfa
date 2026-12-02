-- =====================================================================
-- Bufunfa — schema inicial
-- Valores monetários em CENTAVOS (bigint). Todas as tabelas com RLS.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.payment_method as enum ('credito', 'debito', 'pix', 'dinheiro', 'boleto', 'outro');
create type public.transaction_origin as enum ('importado', 'manual');
create type public.statement_source as enum ('pdf', 'csv', 'ofx', 'manual');
-- Preparado para o "modo conferência" (fase futura)
create type public.transaction_review_status as enum ('ok', 'nao_reconhecido', 'contestado');

-- ---------------------------------------------------------------------
-- Função utilitária: updated_at automático
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- categories
-- icon = nome de um ícone do Lucide (ex.: "utensils")
-- ---------------------------------------------------------------------
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  color      text not null default '#64748b' check (color ~ '^#[0-9a-fA-F]{6}$'),
  icon       text not null default 'tag',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name),
  unique (id, user_id)
);

create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- cards (cartões de crédito)
-- ---------------------------------------------------------------------
create table public.cards (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  bank        text,
  last4       text check (last4 ~ '^[0-9]{4}$'),
  closing_day smallint not null check (closing_day between 1 and 31),
  due_day     smallint not null check (due_day between 1 and 31),
  color       text not null default '#059669' check (color ~ '^#[0-9a-fA-F]{6}$'),
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id)
);

create trigger cards_updated_at before update on public.cards
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- statements (faturas: um por cartão + mês de referência)
-- reference_month é sempre o 1º dia do mês (ex.: 2026-12-01)
-- ---------------------------------------------------------------------
create table public.statements (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  card_id         uuid not null,
  reference_month date not null check (extract(day from reference_month) = 1),
  total_cents     bigint,           -- total informado na fatura (se houver)
  source          public.statement_source not null default 'manual',
  imported_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (card_id, reference_month),
  unique (id, user_id),
  foreign key (card_id, user_id) references public.cards (id, user_id) on delete cascade
);

create trigger statements_updated_at before update on public.statements
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- installment_groups (compra parcelada: agrupa as N parcelas)
-- ---------------------------------------------------------------------
create table public.installment_groups (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  description        text not null,
  total_cents        bigint not null check (total_cents > 0),
  installments_count smallint not null check (installments_count between 2 and 72),
  purchase_date      date not null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (id, user_id)
);

create trigger installment_groups_updated_at before update on public.installment_groups
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- transactions (lançamentos — a "conta geral" é esta tabela inteira)
--   amount_cents é sempre positivo; is_refund indica estorno/crédito.
--   card_id é obrigatório quando payment_method = 'credito'.
--   reference_month: mês em que o lançamento conta (fatura, no crédito).
-- ---------------------------------------------------------------------
create table public.transactions (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users (id) on delete cascade,
  payment_method       public.payment_method not null default 'credito',
  card_id              uuid,
  statement_id         uuid,
  reference_month      date not null check (extract(day from reference_month) = 1),
  purchase_date        date not null,
  description_original text not null,
  display_name         text,
  amount_cents         bigint not null check (amount_cents > 0),
  category_id          uuid,
  installment_group_id uuid,
  installment_number   smallint check (installment_number >= 1),
  installment_total    smallint check (installment_total >= 1),
  is_refund            boolean not null default false,
  is_fee               boolean not null default false,
  notes                text,
  origin               public.transaction_origin not null default 'manual',
  review_status        public.transaction_review_status not null default 'ok',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  constraint transactions_card_required_for_credit
    check (payment_method <> 'credito' or card_id is not null),
  constraint transactions_installment_pair
    check ((installment_number is null) = (installment_total is null)),
  constraint transactions_installment_range
    check (installment_number is null or installment_number <= installment_total),

  foreign key (card_id, user_id) references public.cards (id, user_id) on delete cascade,
  foreign key (statement_id, user_id) references public.statements (id, user_id) on delete set null (statement_id),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete set null (category_id),
  foreign key (installment_group_id, user_id) references public.installment_groups (id, user_id) on delete cascade
);

create trigger transactions_updated_at before update on public.transactions
  for each row execute function public.set_updated_at();

create index transactions_user_month_idx on public.transactions (user_id, reference_month desc);
create index transactions_user_date_idx on public.transactions (user_id, purchase_date desc);
create index transactions_card_month_idx on public.transactions (card_id, reference_month);
create index transactions_statement_idx on public.transactions (statement_id);
create index transactions_group_idx on public.transactions (installment_group_id);
create index transactions_category_idx on public.transactions (category_id);

-- ---------------------------------------------------------------------
-- merchant_rules (renomear estabelecimento / categoria que aprende)
-- pattern é comparado com a descrição original normalizada (maiúsculas, sem acento)
-- ---------------------------------------------------------------------
create table public.merchant_rules (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  pattern      text not null check (char_length(pattern) between 2 and 120),
  match_type   text not null default 'contains' check (match_type in ('contains', 'exact', 'starts_with')),
  display_name text,
  category_id  uuid,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, pattern),
  check (display_name is not null or category_id is not null),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);

create trigger merchant_rules_updated_at before update on public.merchant_rules
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Row Level Security: cada usuário só enxerga os próprios dados
-- ---------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.categories         enable row level security;
alter table public.cards              enable row level security;
alter table public.statements         enable row level security;
alter table public.installment_groups enable row level security;
alter table public.transactions       enable row level security;
alter table public.merchant_rules     enable row level security;

create policy "profiles: dono" on public.profiles
  for all to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "categories: dono" on public.categories
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "cards: dono" on public.cards
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "statements: dono" on public.statements
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "installment_groups: dono" on public.installment_groups
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "transactions: dono" on public.transactions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "merchant_rules: dono" on public.merchant_rules
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- Permissões da Data API (explícitas; não dependem da opção
-- "Grant API access to new tables automatically" do painel).
-- Usuários anônimos não acessam nada; o RLS restringe cada linha ao dono.
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on
  public.profiles,
  public.categories,
  public.cards,
  public.statements,
  public.installment_groups,
  public.transactions,
  public.merchant_rules
to authenticated;

grant all on
  public.profiles,
  public.categories,
  public.cards,
  public.statements,
  public.installment_groups,
  public.transactions,
  public.merchant_rules
to service_role;

-- ---------------------------------------------------------------------
-- Novo usuário: cria o perfil e as categorias padrão
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'));

  insert into public.categories (user_id, name, color, icon, is_default) values
    (new.id, 'Alimentação', '#f97316', 'utensils',        true),
    (new.id, 'Delivery',    '#ef4444', 'bike',            true),
    (new.id, 'Mercado',     '#22c55e', 'shopping-cart',   true),
    (new.id, 'Transporte',  '#3b82f6', 'car',             true),
    (new.id, 'Assinaturas', '#8b5cf6', 'repeat',          true),
    (new.id, 'Saúde',       '#ec4899', 'heart-pulse',     true),
    (new.id, 'Lazer',       '#eab308', 'party-popper',    true),
    (new.id, 'Compras',     '#06b6d4', 'shopping-bag',    true),
    (new.id, 'Casa',        '#a16207', 'house',           true),
    (new.id, 'Educação',    '#6366f1', 'graduation-cap',  true),
    (new.id, 'Viagem',      '#0ea5e9', 'plane',           true),
    (new.id, 'Taxas',       '#dc2626', 'receipt-text',    true),
    (new.id, 'Outros',      '#64748b', 'tag',             true);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
