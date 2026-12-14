/**
 * "A pagar este mês": as faturas de todos os cartões que vencem num mês, somadas.
 * Função pura: recebe cartões, faturas importadas e totais dos lançamentos.
 */
import { addMonths, daysUntil, statementDates } from "@/lib/dates";
import type { Card } from "@/lib/types";

export type BillStatus =
  /** Ainda não fechou: o valor pode crescer. */
  | "aberta"
  /** Fechou e foi importada: o valor é o da fatura. */
  | "importada"
  /** Fechou e não foi importada: o valor pode estar incompleto. */
  | "falta_importar";

export type Bill = {
  card: Card;
  month: string;
  closing: string;
  due: string;
  /** Dias até o vencimento (negativo = já venceu). */
  daysToDue: number;
  status: BillStatus;
  /** Valor considerado: o total informado pela fatura importada ou, sem ele, a soma dos lançamentos. */
  amountCents: number;
  /** Soma dos lançamentos do app. */
  sumCents: number;
  count: number;
  /** Total que veio na fatura importada (null = não veio). */
  informedCents: number | null;
};

export type BillsInput = {
  cards: Card[];
  statements: { card_id: string; reference_month: string; total_cents: number | null; source: "pdf" | "csv" | "ofx" | "manual" }[];
  totals: { card_id: string; reference_month: string; net_cents: number; count: number }[];
};

/** Faturas que vencem em `month` ("YYYY-MM-01"), em ordem de vencimento. */
export function billsForMonth({ cards, statements, totals }: BillsInput, month: string, today: string): Bill[] {
  const bills: Bill[] = [];
  for (const card of cards) {
    const sum = totals.find((t) => t.card_id === card.id && t.reference_month === month);
    const statement = statements.find((s) => s.card_id === card.id && s.reference_month === month);
    if (!sum && !statement) {
      // cartão arquivado, ou parado nos últimos 3 meses, não entra (nem cobra importação)
      const since = addMonths(month, -3);
      const inUse =
        totals.some((t) => t.card_id === card.id && t.reference_month >= since && t.reference_month <= month) ||
        statements.some((s) => s.card_id === card.id && s.source !== "manual" && s.reference_month >= since && s.reference_month <= month);
      if (card.archived_at || !inUse) continue;
    }

    const { closing, due } = statementDates(month, card.closing_day, card.due_day);
    const imported = Boolean(statement && statement.source !== "manual");
    const status: BillStatus = closing >= today ? "aberta" : imported ? "importada" : "falta_importar";
    const informedCents = imported ? (statement?.total_cents ?? null) : null;
    const sumCents = sum?.net_cents ?? 0;

    bills.push({
      card,
      month,
      closing,
      due,
      daysToDue: daysUntil(due, today),
      status,
      amountCents: informedCents ?? sumCents,
      sumCents,
      count: sum?.count ?? 0,
      informedCents,
    });
  }
  return bills.sort((a, b) => a.due.localeCompare(b.due) || a.card.name.localeCompare(b.card.name));
}

export type MonthBills = {
  month: string;
  bills: Bill[];
  totalCents: number;
  /** Faturas que já fecharam, ainda não venceram e não foram importadas (as que valem o lembrete). */
  missing: Bill[];
  /** Próxima a vencer (a partir de hoje). */
  next: Bill | null;
  /** Total do mês seguinte (parcelas já garantidas + faturas abertas). */
  nextMonthCents: number;
};

/** Resumo do mês: faturas, total, o que falta importar e quanto já tem no mês seguinte. */
export function monthBills(input: BillsInput, month: string, today: string): MonthBills {
  const bills = billsForMonth(input, month, today);
  const following = billsForMonth(input, addMonths(month, 1), today);
  return {
    month,
    bills,
    totalCents: bills.reduce((s, b) => s + b.amountCents, 0),
    missing: bills.filter((b) => b.status === "falta_importar" && b.daysToDue >= 0),
    next: bills.find((b) => b.daysToDue >= 0) ?? null,
    nextMonthCents: following.reduce((s, b) => s + b.amountCents, 0),
  };
}
