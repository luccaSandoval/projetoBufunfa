/**
 * Compromissos: parcelas que ainda vão cair e gastos que se repetem todo mês (assinaturas).
 * Funções puras: recebem lançamentos e devolvem os resumos, sem acessar o banco.
 */
import { merchantKey } from "@/lib/import/categorize";
import { addMonths } from "@/lib/dates";
import { signedAmount, transactionTitle, type PaymentMethod, type Transaction } from "@/lib/types";

// ---------------------------------------------------------------- parcelas futuras

export type InstallmentPlan = {
  groupId: string;
  title: string;
  categoryId: string | null;
  cardId: string | null;
  paymentMethod: PaymentMethod;
  /** Total de parcelas da compra. */
  total: number;
  /** Primeira parcela que ainda vai cair. */
  nextNumber: number;
  /** Quantas parcelas ainda vão cair. */
  remaining: number;
  /** Valor de cada parcela (a próxima). */
  perInstallmentCents: number;
  remainingCents: number;
  /** Mês da última parcela ("YYYY-MM-01"). */
  lastMonth: string;
};

export type FutureInstallments = {
  totalCents: number;
  /** Do mês seguinte em diante, um item por mês (sem buracos até o último). */
  byMonth: { month: string; cents: number; count: number }[];
  plans: InstallmentPlan[];
};

/**
 * Parcelas com mês de referência depois de `afterMonth` ("YYYY-MM-01").
 * Recebe os lançamentos a partir do mês seguinte; o resto é ignorado.
 */
export function futureInstallments(transactions: Transaction[], afterMonth: string): FutureInstallments {
  const rows = transactions.filter((t) => t.installment_group_id && t.reference_month > afterMonth);

  const groups = new Map<string, Transaction[]>();
  for (const t of rows) {
    const list = groups.get(t.installment_group_id!) ?? [];
    list.push(t);
    groups.set(t.installment_group_id!, list);
  }

  const plans: InstallmentPlan[] = [...groups.entries()].map(([groupId, list]) => {
    list.sort((a, b) => (a.installment_number ?? 0) - (b.installment_number ?? 0) || a.reference_month.localeCompare(b.reference_month));
    const first = list[0];
    return {
      groupId,
      title: transactionTitle(first),
      categoryId: first.category_id,
      cardId: first.card_id,
      paymentMethod: first.payment_method,
      total: first.installment_total ?? list.length,
      nextNumber: first.installment_number ?? 1,
      remaining: list.length,
      perInstallmentCents: first.amount_cents,
      remainingCents: list.reduce((s, t) => s + signedAmount(t), 0),
      lastMonth: list.reduce((m, t) => (t.reference_month > m ? t.reference_month : m), first.reference_month),
    };
  });
  // as que acabam antes primeiro; depois as maiores
  plans.sort((a, b) => a.lastMonth.localeCompare(b.lastMonth) || b.remainingCents - a.remainingCents);

  const perMonth = new Map<string, { cents: number; count: number }>();
  for (const t of rows) {
    const m = perMonth.get(t.reference_month) ?? { cents: 0, count: 0 };
    m.cents += signedAmount(t);
    m.count += 1;
    perMonth.set(t.reference_month, m);
  }
  const lastMonth = [...perMonth.keys()].sort().at(-1);
  const byMonth: FutureInstallments["byMonth"] = [];
  if (lastMonth) {
    for (let m = addMonths(afterMonth, 1); m <= lastMonth; m = addMonths(m, 1)) {
      byMonth.push({ month: m, ...(perMonth.get(m) ?? { cents: 0, count: 0 }) });
    }
  }

  return { totalCents: plans.reduce((s, p) => s + p.remainingCents, 0), byMonth, plans };
}

// ---------------------------------------------------------------- assinaturas

/** Meses olhados para achar o que se repete. */
export const SUBSCRIPTION_WINDOW_MONTHS = 6;
/** Em quantos meses diferentes o gasto precisa aparecer. */
const MIN_MONTHS = 3;
/** Diferença aceita entre as cobranças (10% ou R$ 2, o que for maior). */
const TOLERANCE = 0.1;
const TOLERANCE_MIN_CENTS = 200;

export type Subscription = {
  key: string;
  title: string;
  categoryId: string | null;
  cardId: string | null;
  paymentMethod: PaymentMethod;
  /** Valor da cobrança mais recente. */
  amountCents: number;
  /** Quanto mudou em relação à cobrança anterior (0 = igual). */
  changeCents: number;
  /** Em quantos meses apareceu dentro da janela. */
  months: number;
  /** Primeiro mês visto na janela ("YYYY-MM-01"). */
  since: string;
  /** Data da cobrança mais recente ("YYYY-MM-DD"). */
  lastDate: string;
  /** Cobrou neste mês ou no anterior. */
  active: boolean;
};

const monthOfDate = (date: string) => `${date.slice(0, 7)}-01`;

/**
 * Acha gastos que se repetem: mesmo estabelecimento, no máximo uma cobrança por mês, valor
 * parecido e presente em pelo menos 3 meses da janela. Mercado e restaurante, que variam
 * de valor ou aparecem várias vezes no mês, ficam de fora.
 *
 * `transactions`: lançamentos com data de compra dentro da janela; `thisMonth`: "YYYY-MM-01".
 */
export function detectSubscriptions(transactions: Transaction[], thisMonth: string): Subscription[] {
  const candidates = transactions.filter((t) => !t.is_refund && !t.is_fee && !t.installment_group_id && t.amount_cents > 0);

  const groups = new Map<string, Transaction[]>();
  for (const t of candidates) {
    const key = merchantKey(transactionTitle(t)) || transactionTitle(t).trim().toUpperCase();
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(t);
    groups.set(key, list);
  }

  const out: Subscription[] = [];
  for (const [key, list] of groups) {
    const byMonth = new Map<string, Transaction[]>();
    for (const t of list) {
      const m = monthOfDate(t.purchase_date);
      byMonth.set(m, [...(byMonth.get(m) ?? []), t]);
    }
    if (byMonth.size < MIN_MONTHS) continue;
    // assinatura cobra uma vez por mês (tolera um mês com cobrança dupla)
    const multi = [...byMonth.values()].filter((l) => l.length > 1).length;
    if (multi > 1) continue;

    const charges = [...byMonth.values()].map((l) => l.sort((a, b) => b.purchase_date.localeCompare(a.purchase_date))[0]);
    charges.sort((a, b) => b.purchase_date.localeCompare(a.purchase_date));
    const amounts = charges.map((t) => t.amount_cents).sort((a, b) => a - b);
    const median = amounts[Math.floor(amounts.length / 2)];
    const tolerance = Math.max(median * TOLERANCE, TOLERANCE_MIN_CENTS);
    // reajuste de preço acontece: basta a maioria das cobranças estar perto da mediana
    const near = amounts.filter((a) => Math.abs(a - median) <= tolerance).length;
    if (near < Math.max(MIN_MONTHS, Math.ceil(amounts.length * 0.75))) continue;

    const [last, previous] = charges;
    const lastMonth = monthOfDate(last.purchase_date);
    out.push({
      key,
      title: transactionTitle(last),
      categoryId: last.category_id,
      cardId: last.card_id,
      paymentMethod: last.payment_method,
      amountCents: last.amount_cents,
      changeCents: previous ? last.amount_cents - previous.amount_cents : 0,
      months: byMonth.size,
      since: [...byMonth.keys()].sort()[0],
      lastDate: last.purchase_date,
      active: lastMonth >= addMonths(thisMonth, -1),
    });
  }

  return out.sort((a, b) => Number(b.active) - Number(a.active) || b.amountCents - a.amountCents);
}

/** Soma mensal das assinaturas ativas. */
export function monthlySubscriptionCents(subs: Subscription[]): number {
  return subs.filter((s) => s.active).reduce((sum, s) => sum + s.amountCents, 0);
}
