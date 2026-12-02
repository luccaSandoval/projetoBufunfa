-- Orçamento mensal opcional por categoria (em centavos).
alter table public.categories
  add column monthly_budget_cents bigint
  check (monthly_budget_cents is null or monthly_budget_cents > 0);

comment on column public.categories.monthly_budget_cents is
  'Limite de gasto mensal da categoria, em centavos. Nulo = sem orçamento.';
