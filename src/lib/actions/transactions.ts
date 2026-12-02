"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { parseBRLToCents } from "@/lib/money";
import { addMonths, creditReferenceMonth, isISODate, monthInputToISO, monthOf } from "@/lib/dates";
import { MAX_INSTALLMENTS, splitAmount } from "@/lib/installments";
import { PAYMENT_METHOD_VALUES, paymentMethodInfo } from "@/lib/payment-methods";
import { transactionTitle, type Card, type InstallmentScope, type Transaction } from "@/lib/types";
import { formBool, formText, formValues, type ActionState } from "./result";

// ---------------------------------------------------------------------------
// Validação
// ---------------------------------------------------------------------------

const baseSchema = z.object({
  description_original: z.string().trim().min(1, "Descreva o lançamento.").max(200, "Descrição muito longa."),
  display_name: z.string().trim().max(80, "Nome muito longo.").nullable(),
  amount_cents: z.number({ error: "Informe um valor válido, ex.: 45,90." }).int().positive("O valor precisa ser maior que zero."),
  purchase_date: z.string().refine(isISODate, "Informe uma data válida."),
  payment_method: z.enum(PAYMENT_METHOD_VALUES, { error: "Escolha a forma de pagamento." }),
  card_id: z.uuid().nullable(),
  category_id: z.uuid().nullable(),
  reference_month: z.string().nullable(),
  is_refund: z.boolean(),
  is_fee: z.boolean(),
  notes: z.string().trim().max(1000, "Nota muito longa.").nullable(),
  review_status: z.enum(["ok", "nao_reconhecido", "contestado"]),
});

const createSchema = baseSchema
  .extend({
    installments: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_INSTALLMENTS, `No máximo ${MAX_INSTALLMENTS} parcelas.`),
    amount_mode: z.enum(["total", "parcela"]),
  })
  .refine((d) => d.payment_method !== "credito" || d.card_id, { message: "Escolha o cartão.", path: ["card_id"] });

const updateSchema = baseSchema.refine((d) => d.payment_method !== "credito" || d.card_id, {
  message: "Escolha o cartão.",
  path: ["card_id"],
});

function readBase(formData: FormData) {
  const method = String(formData.get("payment_method") ?? "");
  return {
    description_original: String(formData.get("description_original") ?? ""),
    display_name: formText(formData.get("display_name")),
    amount_cents: parseBRLToCents(String(formData.get("amount") ?? "")) ?? Number.NaN,
    purchase_date: String(formData.get("purchase_date") ?? ""),
    payment_method: method,
    card_id: method === "credito" ? formText(formData.get("card_id")) : null,
    category_id: formText(formData.get("category_id")),
    reference_month: monthInputToISO(String(formData.get("reference_month") ?? "")),
    is_refund: formBool(formData.get("is_refund")),
    is_fee: formBool(formData.get("is_fee")),
    notes: formText(formData.get("notes")),
    review_status: String(formData.get("review_status") || "ok"),
  };
}

function revalidateAll() {
  revalidatePath("/lancamentos");
  revalidatePath("/resumo");
  revalidatePath("/faturas");
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function loadCard(supabase: SupabaseClient, cardId: string): Promise<Card | null> {
  const { data } = await supabase.from("cards").select("*").eq("id", cardId).maybeSingle();
  return (data as Card | null) ?? null;
}

/** Mês de referência: o informado, ou calculado pelo cartão / pela data. */
function resolveMonth(override: string | null, purchaseDate: string, card: Card | null): string {
  if (override) return override;
  return card ? creditReferenceMonth(purchaseDate, card.closing_day, card.due_day) : monthOf(purchaseDate);
}

/** Garante uma fatura (statement) por cartão+mês e devolve o id de cada mês. */
async function ensureStatements(supabase: SupabaseClient, userId: string, cardId: string, months: string[]) {
  const unique = [...new Set(months)];
  await supabase.from("statements").upsert(
    unique.map((m) => ({ user_id: userId, card_id: cardId, reference_month: m })),
    { onConflict: "card_id,reference_month", ignoreDuplicates: true },
  );
  const { data } = await supabase
    .from("statements")
    .select("id, reference_month")
    .eq("card_id", cardId)
    .in("reference_month", unique);
  return new Map((data ?? []).map((s: { id: string; reference_month: string }) => [s.reference_month, s.id]));
}

/** Lançamentos já salvos com a mesma data, o mesmo valor e o mesmo tipo (gasto/estorno). */
async function findSimilar(
  supabase: SupabaseClient,
  q: { purchase_date: string; amounts: number[]; is_refund: boolean; excludeId?: string },
) {
  let query = supabase
    .from("transactions")
    .select("*, cards(name)")
    .eq("purchase_date", q.purchase_date)
    .eq("is_refund", q.is_refund)
    .in("amount_cents", [...new Set(q.amounts)])
    .limit(5);
  if (q.excludeId) query = query.neq("id", q.excludeId);
  const { data } = await query;
  return ((data ?? []) as (Transaction & { cards: { name: string } | null })[]).map((t) => ({
    id: t.id,
    title: transactionTitle(t) + (t.installment_number ? ` (${t.installment_number}/${t.installment_total})` : ""),
    amount_cents: t.amount_cents,
    purchase_date: t.purchase_date,
    source: t.payment_method === "credito" ? (t.cards?.name ?? "Cartão") : paymentMethodInfo(t.payment_method).label,
  }));
}

// ---------------------------------------------------------------------------
// Criar
// ---------------------------------------------------------------------------

export async function createTransaction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = createSchema.safeParse({
    ...readBase(formData),
    installments: formBool(formData.get("is_installment")) ? formData.get("installments") : 1,
    amount_mode: formData.get("amount_mode") === "parcela" ? "parcela" : "total",
  });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values: formValues(formData) };
  const d = parsed.data;

  const supabase = await createClient();
  const card = d.card_id ? await loadCard(supabase, d.card_id) : null;
  if (d.card_id && !card) return { fieldErrors: { card_id: ["Cartão não encontrado."] }, values: formValues(formData) };

  const firstMonth = resolveMonth(d.reference_month, d.purchase_date, card);
  const n = d.installments;
  const amounts = n === 1 ? [d.amount_cents] : d.amount_mode === "total" ? splitAmount(d.amount_cents, n) : Array(n).fill(d.amount_cents);
  if (amounts.some((a) => a <= 0)) return { fieldErrors: { amount: ["Valor pequeno demais para tantas parcelas."] }, values: formValues(formData) };
  const months = amounts.map((_, i) => addMonths(firstMonth, i));

  // Já existe algo parecido? Pede confirmação antes (o botão "Salvar mesmo assim" manda confirm_duplicate=1).
  if (formData.get("confirm_duplicate") !== "1") {
    const duplicates = await findSimilar(supabase, {
      purchase_date: d.purchase_date,
      amounts: [d.amount_cents, amounts[0]],
      is_refund: d.is_refund,
    });
    if (duplicates.length) return { duplicates, values: formValues(formData) };
  }

  let groupId: string | null = null;
  if (n > 1) {
    const { data: group, error } = await supabase
      .from("installment_groups")
      .insert({
        user_id: user.id,
        description: d.description_original,
        total_cents: amounts.reduce((a, b) => a + b, 0),
        installments_count: n,
        purchase_date: d.purchase_date,
      })
      .select("id")
      .single();
    if (error || !group) return { error: "Não foi possível salvar a compra parcelada.", values: formValues(formData) };
    groupId = group.id;
  }

  const statements = card ? await ensureStatements(supabase, user.id, card.id, months) : new Map<string, string>();

  const rows = amounts.map((amount, i) => ({
    user_id: user.id,
    payment_method: d.payment_method,
    card_id: d.card_id,
    statement_id: statements.get(months[i]) ?? null,
    reference_month: months[i],
    purchase_date: d.purchase_date,
    description_original: d.description_original,
    display_name: d.display_name,
    amount_cents: amount,
    category_id: d.category_id,
    installment_group_id: groupId,
    installment_number: n > 1 ? i + 1 : null,
    installment_total: n > 1 ? n : null,
    is_refund: d.is_refund,
    is_fee: d.is_fee,
    notes: d.notes,
    origin: "manual" as const,
  }));

  const { error } = await supabase.from("transactions").insert(rows);
  if (error) {
    if (groupId) await supabase.from("installment_groups").delete().eq("id", groupId);
    return { error: "Não foi possível salvar o lançamento. Tente novamente.", values: formValues(formData) };
  }

  revalidateAll();
  if (formData.get("intent") === "save_new") redirect(`/lancamentos/novo?salvo=${Date.now()}`);
  redirect(`/lancamentos?mes=${firstMonth.slice(0, 7)}&salvo=${n > 1 ? n : 1}`);
}

// ---------------------------------------------------------------------------
// Editar
// ---------------------------------------------------------------------------

export async function updateTransaction(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { data: current } = await supabase.from("transactions").select("*").eq("id", id).maybeSingle();
  if (!current) return { error: "Lançamento não encontrado.", values: formValues(formData) };
  const tx = current as Transaction;

  const scope = (String(formData.get("scope") ?? "one") as InstallmentScope) || "one";
  const raw = readBase(formData);

  // Em edição de várias parcelas, data/forma/cartão/mês continuam os de cada parcela.
  const multi = tx.installment_group_id && scope !== "one";
  const parsed = updateSchema.safeParse(
    multi
      ? { ...raw, purchase_date: tx.purchase_date, payment_method: tx.payment_method, card_id: tx.card_id, reference_month: tx.reference_month }
      : raw,
  );
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values: formValues(formData) };
  const d = parsed.data;

  const shared = {
    description_original: d.description_original,
    display_name: d.display_name,
    amount_cents: d.amount_cents,
    category_id: d.category_id,
    is_refund: d.is_refund,
    is_fee: d.is_fee,
    notes: d.notes,
    review_status: d.review_status,
  };

  if (multi) {
    let query = supabase.from("transactions").update(shared).eq("installment_group_id", tx.installment_group_id!);
    if (scope === "following") query = query.gte("installment_number", tx.installment_number ?? 1);
    const { error } = await query;
    if (error) return { error: "Não foi possível salvar as parcelas.", values: formValues(formData) };
    await supabase.from("installment_groups").update({ description: d.description_original }).eq("id", tx.installment_group_id!);
  } else {
    const card = d.card_id ? await loadCard(supabase, d.card_id) : null;
    if (d.card_id && !card) return { fieldErrors: { card_id: ["Cartão não encontrado."] }, values: formValues(formData) };
    const month = resolveMonth(d.reference_month, d.purchase_date, card);
    const statements = card ? await ensureStatements(supabase, user.id, card.id, [month]) : new Map<string, string>();

    const { error } = await supabase
      .from("transactions")
      .update({
        ...shared,
        purchase_date: d.purchase_date,
        payment_method: d.payment_method,
        card_id: d.card_id,
        reference_month: month,
        statement_id: statements.get(month) ?? null,
      })
      .eq("id", id);
    if (error) return { error: "Não foi possível salvar o lançamento.", values: formValues(formData) };
  }

  revalidateAll();
  redirect(`/lancamentos?mes=${tx.reference_month.slice(0, 7)}`);
}

// ---------------------------------------------------------------------------
// Excluir e duplicar
// ---------------------------------------------------------------------------

export async function deleteTransaction(id: string, formData: FormData) {
  const supabase = await createClient();
  const { data: current } = await supabase.from("transactions").select("*").eq("id", id).maybeSingle();
  if (!current) redirect("/lancamentos");
  const tx = current as Transaction;
  const scope = String(formData.get("scope") ?? "one") as InstallmentScope;

  if (tx.installment_group_id && scope === "all") {
    await supabase.from("installment_groups").delete().eq("id", tx.installment_group_id);
  } else if (tx.installment_group_id && scope === "following") {
    await supabase
      .from("transactions")
      .delete()
      .eq("installment_group_id", tx.installment_group_id)
      .gte("installment_number", tx.installment_number ?? 1);
  } else {
    await supabase.from("transactions").delete().eq("id", id);
  }

  // Grupo sem parcelas restantes não precisa existir.
  if (tx.installment_group_id && scope !== "all") {
    const { count } = await supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("installment_group_id", tx.installment_group_id);
    if (!count) await supabase.from("installment_groups").delete().eq("id", tx.installment_group_id);
  }

  revalidateAll();
  redirect(`/lancamentos?mes=${tx.reference_month.slice(0, 7)}&excluido=1`);
}

/** Cria uma cópia avulsa (sem vínculo de parcelas) e abre para edição. */
export async function duplicateTransaction(id: string) {
  const supabase = await createClient();
  const { data: current } = await supabase.from("transactions").select("*").eq("id", id).maybeSingle();
  if (!current) redirect("/lancamentos");
  const tx = current as Transaction;

  const rest: Partial<Transaction> = { ...tx };
  delete rest.id;
  delete rest.created_at;
  delete rest.updated_at;
  const { data: copy, error } = await supabase
    .from("transactions")
    .insert({ ...rest, installment_group_id: null, installment_number: null, installment_total: null, origin: "manual" })
    .select("id")
    .single();
  if (error || !copy) redirect(`/lancamentos/${id}`);

  revalidateAll();
  redirect(`/lancamentos/${copy.id}?duplicado=1`);
}

/** Troca só a categoria de um lançamento (usado direto na lista). */
export async function setTransactionCategory(id: string, categoryId: string | null): Promise<{ error?: string }> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!z.uuid().safeParse(id).success || (categoryId && !z.uuid().safeParse(categoryId).success)) {
    return { error: "Categoria inválida." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("transactions").update({ category_id: categoryId }).eq("id", id);
  if (error) return { error: "Não foi possível trocar a categoria." };
  revalidateAll();
  return {};
}
