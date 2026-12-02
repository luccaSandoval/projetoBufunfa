import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Card, Category, PaymentMethod, Transaction } from "@/lib/types";
import type { MerchantRule } from "@/lib/import/categorize";

/** Todas as consultas usam o cliente do usuário logado: o RLS filtra por dono. */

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
  /** "card:<id>" ou um método de pagamento. */
  source?: string;
  categoryId?: string;
  q?: string;
  minCents?: number;
  maxCents?: number;
};

export async function getTransactions(filters: TransactionFilters): Promise<Transaction[]> {
  const supabase = await createClient();
  let query = supabase
    .from("transactions")
    .select("*")
    .order("purchase_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1000);

  if (filters.month) query = query.eq("reference_month", filters.month);
  if (filters.source?.startsWith("card:")) query = query.eq("card_id", filters.source.slice(5));
  else if (filters.source) query = query.eq("payment_method", filters.source as PaymentMethod);
  if (filters.categoryId === "none") query = query.is("category_id", null);
  else if (filters.categoryId) query = query.eq("category_id", filters.categoryId);
  if (filters.minCents != null) query = query.gte("amount_cents", filters.minCents);
  if (filters.maxCents != null) query = query.lte("amount_cents", filters.maxCents);
  if (filters.q) {
    const term = filters.q.replace(/[%,()]/g, " ").trim();
    if (term) query = query.or(`description_original.ilike.%${term}%,display_name.ilike.%${term}%,notes.ilike.%${term}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data as Transaction[];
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
