import "server-only";
import { cache } from "react";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import type { Card, Category, PaymentMethod, Transaction } from "@/lib/types";
import type { MerchantRule } from "@/lib/import/categorize";
import { detectSubscriptions, futureInstallments, SUBSCRIPTION_WINDOW_MONTHS } from "@/lib/commitments";
import { addMonths, monthOf, todayISO } from "@/lib/dates";
import { monthBills } from "@/lib/bills";

/** Todas as consultas usam o cliente do usuário logado: o RLS filtra por dono. */

/** Nome de exibição do usuário logado (uma consulta só por requisição). */
export const getDisplayName = cache(async (): Promise<string | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  return data?.display_name?.trim() || null;
});

export async function getCategories(): Promise<Category[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("categories").select("*").order("name");
  if (error) throw error;
  return data as Category[];
}

export async function getCards(opts: { includeArchived?: boolean } = {}): Promise<Card[]> {
  const supabase = await createClient();
  let query = supabase.from("cards").select("*").order("name");
  if (!opts.includeArchived) query = query.is("archived_at", null);
  const { data, error } = await query;
  if (error) throw error;
  return data as Card[];
}

export async function getCard(id: string): Promise<Card | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("cards").select("*").eq("id", id).maybeSingle();
  return (data as Card | null) ?? null;
}

export async function getCategory(id: string): Promise<Category | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("*").eq("id", id).maybeSingle();
  return (data as Category | null) ?? null;
}

export async function getTransaction(id: string): Promise<Transaction | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("transactions").select("*").eq("id", id).maybeSingle();
  return (data as Transaction | null) ?? null;
}

export type TransactionFilters = {
  /** Mês de referência "YYYY-MM-01"; vazio = todos. */
  month?: string;
  /** Intervalo de meses (inclusive), para séries históricas. */
  fromMonth?: string;
  toMonth?: string;
  /** Período pela data da compra ("YYYY-MM-DD", inclusive). */
  fromDate?: string;
  toDate?: string;
  /** "card:<id>" ou um método de pagamento. */
  source?: string;
  /** Uma ou mais categorias; "none" = sem categoria. */
  categoryIds?: string[];
  q?: string;
  minCents?: number;
  maxCents?: number;
  reviewStatus?: "ok" | "nao_reconhecido" | "contestado";
  /** Só parcelas (lançamentos de compra parcelada). */
  installmentsOnly?: boolean;
  limit?: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O Supabase devolve no máximo 1000 linhas por pedido; buscamos em páginas. */
const PAGE = 1000;

export async function getTransactions(filters: TransactionFilters): Promise<Transaction[]> {
  const supabase = await createClient();
  const max = filters.limit ?? 5000;
  const rows: Transaction[] = [];

  for (let from = 0; from < max; from += PAGE) {
    let query = supabase
      .from("transactions")
      .select("*")
      .order("purchase_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, Math.min(from + PAGE, max) - 1);

    if (filters.month) query = query.eq("reference_month", filters.month);
    if (filters.fromMonth) query = query.gte("reference_month", filters.fromMonth);
    if (filters.toMonth) query = query.lte("reference_month", filters.toMonth);
    if (filters.fromDate) query = query.gte("purchase_date", filters.fromDate);
    if (filters.toDate) query = query.lte("purchase_date", filters.toDate);
    if (filters.source?.startsWith("card:")) query = query.eq("card_id", filters.source.slice(5));
    else if (filters.source) query = query.eq("payment_method", filters.source as PaymentMethod);
    if (filters.categoryIds?.length) {
      const withoutCategory = filters.categoryIds.includes("none");
      // só ids válidos entram no filtro (o valor vem da URL)
      const ids = filters.categoryIds.filter((id) => UUID.test(id));
      if (withoutCategory && ids.length) query = query.or(`category_id.is.null,category_id.in.(${ids.join(",")})`);
      else if (withoutCategory) query = query.is("category_id", null);
      else query = query.in("category_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
    }
    if (filters.minCents != null) query = query.gte("amount_cents", filters.minCents);
    if (filters.maxCents != null) query = query.lte("amount_cents", filters.maxCents);
    if (filters.reviewStatus) query = query.eq("review_status", filters.reviewStatus);
    if (filters.installmentsOnly) query = query.not("installment_group_id", "is", null);
    if (filters.q) {
      const term = filters.q.replace(/[%,()]/g, " ").trim();
      if (term) query = query.or(`description_original.ilike.%${term}%,display_name.ilike.%${term}%,notes.ilike.%${term}%`);
    }

    const { data, error } = await query;
    if (error) throw error;
    rows.push(...(data as Transaction[]));
    if (data.length < PAGE) break;
  }
  return rows;
}

/** Meses de referência que têm lançamentos (para o seletor de mês). */
export async function getTransactionMonths(): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select("reference_month")
    .order("reference_month", { ascending: false })
    .limit(5000);
  if (error) throw error;
  return [...new Set((data as { reference_month: string }[]).map((r) => r.reference_month))];
}

/** Regras de estabelecimento (renomear / categoria aprendida). */
export async function getMerchantRules(): Promise<MerchantRule[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("merchant_rules")
    .select("id, pattern, match_type, display_name, category_id")
    .order("pattern");
  if (error) throw error;
  return data as MerchantRule[];
}

export type Statement = {
  id: string;
  card_id: string;
  reference_month: string;
  total_cents: number | null;
  source: "pdf" | "csv" | "ofx" | "manual";
  imported_at: string | null;
};

export async function getStatements(cardId?: string): Promise<Statement[]> {
  const supabase = await createClient();
  let query = supabase
    .from("statements")
    .select("id, card_id, reference_month, total_cents, source, imported_at")
    .order("reference_month", { ascending: false });
  if (cardId) query = query.eq("card_id", cardId);
  const { data, error } = await query;
  if (error) throw error;
  return data as Statement[];
}

/** Totais de cada fatura (cartão + mês), calculados a partir dos lançamentos. */
export async function getStatementTotals(): Promise<{ card_id: string; reference_month: string; net_cents: number; count: number }[]> {
  const supabase = await createClient();
  const data: { card_id: string; reference_month: string; amount_cents: number; is_refund: boolean }[] = [];
  for (let from = 0; from < 50_000; from += PAGE) {
    const { data: page, error } = await supabase
      .from("transactions")
      .select("card_id, reference_month, amount_cents, is_refund")
      .eq("payment_method", "credito")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    data.push(...page);
    if (page.length < PAGE) break;
  }
  const map = new Map<string, { card_id: string; reference_month: string; net_cents: number; count: number }>();
  for (const t of data) {
    const key = `${t.card_id}|${t.reference_month}`;
    const row = map.get(key) ?? { card_id: t.card_id, reference_month: t.reference_month, net_cents: 0, count: 0 };
    row.net_cents += t.is_refund ? -t.amount_cents : t.amount_cents;
    row.count++;
    map.set(key, row);
  }
  return [...map.values()];
}

/** Lançamentos marcados como "não reconheço" ou "contestado", de qualquer mês. */
export async function getFlaggedTransactions(): Promise<Transaction[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .neq("review_status", "ok")
    .order("purchase_date", { ascending: false })
    .limit(200);
  if (error) throw error;
  return data as Transaction[];
}

/** Parcelas que ainda vão cair, do mês que vem em diante (uma consulta só por requisição). */
export const getFutureInstallments = cache(async () => {
  const thisMonth = monthOf(todayISO());
  const rows = await getTransactions({ fromMonth: addMonths(thisMonth, 1), installmentsOnly: true, limit: 20000 });
  return futureInstallments(rows, thisMonth);
});

/** Gastos que se repetem todo mês, achados nos últimos meses (uma consulta só por requisição). */
export const getSubscriptions = cache(async () => {
  const thisMonth = monthOf(todayISO());
  const fromDate = addMonths(thisMonth, -(SUBSCRIPTION_WINDOW_MONTHS - 1));
  const rows = await getTransactions({ fromDate, limit: 20000 });
  return detectSubscriptions(rows, thisMonth);
});

/** "A pagar este mês": faturas de todos os cartões que vencem no mês de hoje. */
export const getMonthBills = cache(async () => {
  const [cards, statements, totals] = await Promise.all([getCards({ includeArchived: true }), getStatements(), getStatementTotals()]);
  const today = todayISO();
  return monthBills({ cards, statements, totals }, monthOf(today), today);
});
