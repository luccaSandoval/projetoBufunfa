/** Tipos das tabelas do banco (espelham supabase/migrations). */

export type PaymentMethod = "credito" | "debito" | "pix" | "dinheiro" | "boleto" | "outro";
export type TransactionOrigin = "importado" | "manual";
export type ReviewStatus = "ok" | "nao_reconhecido" | "contestado";

export type Category = {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string;
  is_default: boolean;
  /** Orçamento mensal em centavos (null = sem orçamento). */
  monthly_budget_cents: number | null;
};

export type Card = {
  id: string;
  user_id: string;
  name: string;
  bank: string | null;
  last4: string | null;
  closing_day: number;
  due_day: number;
  color: string;
  archived_at: string | null;
};

export type Transaction = {
  id: string;
  user_id: string;
  payment_method: PaymentMethod;
  card_id: string | null;
  statement_id: string | null;
  /** Sempre o 1º dia do mês: "2026-12-01". */
  reference_month: string;
  /** "YYYY-MM-DD" */
  purchase_date: string;
  description_original: string;
  display_name: string | null;
  /** Sempre positivo; is_refund indica estorno/crédito. */
  amount_cents: number;
  category_id: string | null;
  installment_group_id: string | null;
  installment_number: number | null;
  installment_total: number | null;
  is_refund: boolean;
  is_fee: boolean;
  notes: string | null;
  origin: TransactionOrigin;
  review_status: ReviewStatus;
  created_at: string;
  updated_at: string;
};

/** Escopo de edição/exclusão de compras parceladas. */
export type InstallmentScope = "one" | "following" | "all";

/** Valor com sinal: gasto positivo, estorno negativo. */
export function signedAmount(t: Pick<Transaction, "amount_cents" | "is_refund">): number {
  return t.is_refund ? -t.amount_cents : t.amount_cents;
}

export function transactionTitle(t: Pick<Transaction, "display_name" | "description_original">): string {
  return t.display_name?.trim() || t.description_original;
}
