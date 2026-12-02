"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { addMonths, isISODate, monthOf } from "@/lib/dates";

/** Lançamento já salvo, no formato mínimo usado para achar duplicados na revisão. */
export type ExistingItem = {
  id: string;
  purchase_date: string;
  reference_month: string;
  amount_cents: number;
  is_refund: boolean;
  installment_number: number | null;
  installment_total: number | null;
  description_original: string;
};

const monthSchema = z.string().regex(/^\d{4}-\d{2}-01$/);

/**
 * Lançamentos do cartão no mês escolhido e nos vizinhos
 * (a mesma compra pode ter caído num mês diferente quando lançada à mão).
 */
export async function getExistingForImport(cardId: string, referenceMonth: string): Promise<ExistingItem[]> {
  const user = await getCurrentUser();
  if (!user) return [];
  if (!z.uuid().safeParse(cardId).success || !monthSchema.safeParse(referenceMonth).success) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("transactions")
    .select("id, purchase_date, reference_month, amount_cents, is_refund, installment_number, installment_total, description_original")
    .eq("card_id", cardId)
    .gte("reference_month", addMonths(referenceMonth, -1))
    .lte("reference_month", addMonths(referenceMonth, 1))
    .limit(3000);
  return (data ?? []) as ExistingItem[];
}

const itemSchema = z
  .object({
    purchase_date: z.string().refine(isISODate),
    description_original: z.string().trim().min(1).max(200),
    display_name: z.string().trim().max(80).nullable(),
    amount_cents: z.number().int().positive().max(100_000_000_00),
    category_id: z.uuid().nullable(),
    is_refund: z.boolean(),
    is_fee: z.boolean(),
    installment_number: z.number().int().min(1).max(72).nullable(),
    installment_total: z.number().int().min(2).max(72).nullable(),
  })
  .refine((i) => (i.installment_number === null) === (i.installment_total === null))
  .refine((i) => i.installment_number === null || i.installment_number <= i.installment_total!);

const ruleSchema = z
  .object({
    pattern: z.string().trim().min(2).max(120),
    display_name: z.string().trim().max(80).nullable(),
    category_id: z.uuid().nullable(),
  })
  .refine((r) => r.display_name || r.category_id);

const importSchema = z.object({
  card_id: z.uuid(),
  reference_month: monthSchema,
  source: z.enum(["pdf", "csv", "ofx"]),
  statement_total_cents: z.number().int().positive().nullable(),
  items: z.array(itemSchema).min(1, "Selecione pelo menos um lançamento.").max(2000),
  rules: z.array(ruleSchema).max(500),
});

export type ImportInput = z.input<typeof importSchema>;

/** Aprendizado: regras de estabelecimento vindas das edições na revisão. */
async function saveLearnedRules(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, rules: z.infer<typeof ruleSchema>[]) {
  if (!rules.length) return;
  const unique = new Map(rules.map((r) => [r.pattern, r]));
  await supabase.from("merchant_rules").upsert(
    [...unique.values()].map((r) => ({
      user_id: userId,
      pattern: r.pattern,
      match_type: "contains",
      display_name: r.display_name || null,
      category_id: r.category_id,
    })),
    { onConflict: "user_id,pattern" },
  );
}

export async function importStatement(input: ImportInput): Promise<{ error: string } | undefined> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = importSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: first?.path[0] === "items" && first.path.length === 1 ? first.message : "Algum lançamento tem dados inválidos. Confira datas e valores." };
  }
  const d = parsed.data;
  const supabase = await createClient();

  const { data: card } = await supabase.from("cards").select("id").eq("id", d.card_id).maybeSingle();
  if (!card) return { error: "Cartão não encontrado." };

  // Fatura do mês: cria ou atualiza com a origem da importação
  const { data: statement, error: stError } = await supabase
    .from("statements")
    .upsert(
      {
        user_id: user.id,
        card_id: d.card_id,
        reference_month: d.reference_month,
        source: d.source,
        imported_at: new Date().toISOString(),
        total_cents: d.statement_total_cents,
      },
      { onConflict: "card_id,reference_month" },
    )
    .select("id")
    .single();
  if (stError || !statement) return { error: "Não consegui registrar a fatura. Tente de novo." };

  const rows = d.items.map((i) => ({
    user_id: user.id,
    payment_method: "credito" as const,
    card_id: d.card_id,
    statement_id: statement.id,
    reference_month: d.reference_month,
    purchase_date: i.purchase_date,
    description_original: i.description_original,
    display_name: i.display_name || null,
    amount_cents: i.amount_cents,
    category_id: i.category_id,
    installment_number: i.installment_number,
    installment_total: i.installment_total,
    is_refund: i.is_refund,
    is_fee: i.is_fee,
    origin: "importado" as const,
  }));
  const { error: txError } = await supabase.from("transactions").insert(rows);
  if (txError) return { error: "Não consegui salvar os lançamentos. Nada foi importado; tente de novo." };

  await saveLearnedRules(supabase, user.id, d.rules);

  revalidatePath("/lancamentos");
  revalidatePath("/resumo");
  revalidatePath("/faturas");
  redirect(`/lancamentos?mes=${d.reference_month.slice(0, 7)}&origem=card:${d.card_id}&importado=${rows.length}`);
}

// ---------------------------------------------------------------------------
// Extrato de conta corrente (Pix, débito, boleto… sem cartão)
// ---------------------------------------------------------------------------

/** Lançamentos fora do cartão no período do extrato, para achar duplicados na revisão. */
export async function getExistingForAccount(fromDate: string, toDate: string): Promise<ExistingItem[]> {
  const user = await getCurrentUser();
  if (!user || !isISODate(fromDate) || !isISODate(toDate)) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("transactions")
    .select("id, purchase_date, reference_month, amount_cents, is_refund, installment_number, installment_total, description_original")
    .neq("payment_method", "credito")
    .gte("purchase_date", fromDate)
    .lte("purchase_date", toDate)
    .limit(3000);
  return (data ?? []) as ExistingItem[];
}

const accountImportSchema = z.object({
  source: z.enum(["pdf", "csv", "ofx"]),
  items: z
    .array(
      z.object({
        purchase_date: z.string().refine(isISODate),
        description_original: z.string().trim().min(1).max(200),
        display_name: z.string().trim().max(80).nullable(),
        amount_cents: z.number().int().positive().max(100_000_000_00),
        category_id: z.uuid().nullable(),
        is_fee: z.boolean(),
        payment_method: z.enum(["debito", "pix", "dinheiro", "boleto", "outro"]),
      }),
    )
    .min(1, "Selecione pelo menos um lançamento.")
    .max(2000),
  rules: z.array(ruleSchema).max(500),
});

export type AccountImportInput = z.input<typeof accountImportSchema>;

/** Salva as saídas do extrato como lançamentos sem cartão; o mês é o da data de cada um. */
export async function importAccountStatement(input: AccountImportInput): Promise<{ error: string } | undefined> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = accountImportSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: first?.path[0] === "items" && first.path.length === 1 ? first.message : "Algum lançamento tem dados inválidos. Confira datas e valores." };
  }
  const d = parsed.data;
  const supabase = await createClient();

  const rows = d.items.map((i) => ({
    user_id: user.id,
    payment_method: i.payment_method,
    card_id: null,
    statement_id: null,
    reference_month: monthOf(i.purchase_date),
    purchase_date: i.purchase_date,
    description_original: i.description_original,
    display_name: i.display_name || null,
    amount_cents: i.amount_cents,
    category_id: i.category_id,
    is_refund: false,
    is_fee: i.is_fee,
    origin: "importado" as const,
  }));
  const { error } = await supabase.from("transactions").insert(rows);
  if (error) return { error: "Não consegui salvar os lançamentos. Nada foi importado; tente de novo." };

  await saveLearnedRules(supabase, user.id, d.rules);

  revalidatePath("/lancamentos");
  revalidatePath("/resumo");
  const lastMonth = rows.map((r) => r.reference_month).sort().at(-1)!;
  redirect(`/lancamentos?mes=${lastMonth.slice(0, 7)}&importado=${rows.length}`);
}
