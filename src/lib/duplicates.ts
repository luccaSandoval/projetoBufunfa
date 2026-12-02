import type { Transaction } from "@/lib/types";

type DupFields = Pick<Transaction, "amount_cents" | "purchase_date" | "is_refund" | "installment_number">;

/**
 * Dois lançamentos com a mesma chave são "possíveis duplicados":
 * mesmo valor, mesma data da compra, mesmo tipo (gasto/estorno) e mesma parcela.
 * A parcela entra na chave para as parcelas de uma mesma compra (1/10, 2/10…)
 * não serem confundidas entre si.
 */
export function duplicateKey(t: DupFields): string {
  return `${t.amount_cents}|${t.purchase_date}|${t.is_refund ? 1 : 0}|${t.installment_number ?? ""}`;
}

/** Só os lançamentos que têm pelo menos um "gêmeo" na lista. */
export function findDuplicates<T extends DupFields>(transactions: T[]): T[] {
  const count = new Map<string, number>();
  for (const t of transactions) count.set(duplicateKey(t), (count.get(duplicateKey(t)) ?? 0) + 1);
  return transactions.filter((t) => (count.get(duplicateKey(t)) ?? 0) > 1);
}
