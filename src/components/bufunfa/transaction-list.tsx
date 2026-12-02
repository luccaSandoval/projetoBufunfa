import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { CategoryIcon } from "@/components/bufunfa/category-badge";
import { CategoryQuickSelect } from "@/components/bufunfa/category-quick-select";
import { formatDateBR } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { paymentMethodInfo } from "@/lib/payment-methods";
import { signedAmount, transactionTitle, type Card, type Category, type Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

function sourceLabel(t: Transaction, cardsById: Map<string, Card>) {
  if (t.payment_method === "credito" && t.card_id) return cardsById.get(t.card_id)?.name ?? "Cartão";
  return paymentMethodInfo(t.payment_method).label;
}

/**
 * Linha clicável (abre o lançamento) com a categoria editável ali mesmo.
 * O link cobre a linha inteira; o seletor fica por cima dele.
 */
export function TransactionRow({
  t,
  category,
  categories,
  source,
  showDate,
}: {
  t: Transaction;
  category?: Category;
  categories: Category[];
  source: string;
  /** Mostra a data na linha (quando a lista não está agrupada por dia). */
  showDate?: boolean;
}) {
  const amount = signedAmount(t);
  return (
    <li className="relative flex items-center gap-3 px-3 py-3 transition-colors hover:bg-muted sm:px-4">
      <CategoryIcon color={category?.color} icon={category?.icon} />
      <div className="min-w-0 flex-1">
        <Link href={`/lancamentos/${t.id}`} className="block truncate text-sm font-medium after:absolute after:inset-0 after:content-['']">
          {transactionTitle(t)}
        </Link>
        <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
          <CategoryQuickSelect transactionId={t.id} categoryId={t.category_id} categories={categories} className="relative z-10" />
          <span className="truncate">
            {showDate && <>{formatDateBR(t.purchase_date)} · </>}
            {source}
            {t.installment_number && (
              <>
                {" "}
                · <span className="font-medium text-foreground">{t.installment_number}/{t.installment_total}</span>
              </>
            )}
            {t.is_fee && <> · taxa</>}
          </span>
        </div>
        {t.review_status !== "ok" && (
          <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
            <ShieldAlert className="size-3" aria-hidden />
            {t.review_status === "contestado" ? "Contestado" : "Não reconheço"}
          </p>
        )}
      </div>
      <span className={cn("shrink-0 text-sm font-semibold tabular-nums", amount < 0 && "text-primary")}>
        {amount < 0 ? `− ${formatBRL(-amount)}` : formatBRL(amount)}
      </span>
    </li>
  );
}

/**
 * Lista de lançamentos na ordem recebida. Agrupa pela data da compra quando a ordem é por data;
 * com `groupByDate={false}` (ordem por valor) vira uma lista só, com a data em cada linha.
 */
export function TransactionList({
  transactions,
  cards,
  categories,
  groupByDate = true,
}: {
  transactions: Transaction[];
  cards: Card[];
  categories: Category[];
  groupByDate?: boolean;
}) {
  const cardsById = new Map(cards.map((c) => [c.id, c]));
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const byDate = new Map<string, Transaction[]>();
  for (const t of transactions) byDate.set(t.purchase_date, [...(byDate.get(t.purchase_date) ?? []), t]);
  const count = (
    <p className="text-center text-xs text-muted-foreground">
      {transactions.length} {transactions.length === 1 ? "lançamento" : "lançamentos"}
    </p>
  );

  if (!groupByDate) {
    return (
      <div className="grid min-w-0 gap-4">
        <ul className="min-w-0 divide-y overflow-hidden rounded-xl border">
          {transactions.map((t) => (
            <TransactionRow
              key={t.id}
              t={t}
              category={t.category_id ? categoriesById.get(t.category_id) : undefined}
              categories={categories}
              source={sourceLabel(t, cardsById)}
              showDate
            />
          ))}
        </ul>
        {count}
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-4">
      {[...byDate.entries()].map(([date, items]) => (
        <section key={date} className="min-w-0">
          <h3 className="mb-1.5 px-1 text-xs font-medium text-muted-foreground">{formatDateBR(date)}</h3>
          <ul className="divide-y overflow-hidden rounded-xl border">
            {items.map((t) => (
              <TransactionRow key={t.id} t={t} category={t.category_id ? categoriesById.get(t.category_id) : undefined} categories={categories} source={sourceLabel(t, cardsById)} />
            ))}
          </ul>
        </section>
      ))}
      {count}
    </div>
  );
}

/** Gastos, estornos e total líquido de uma lista. */
export function sumTransactions(transactions: Transaction[]) {
  let spent = 0;
  let refunds = 0;
  for (const t of transactions) {
    if (t.is_refund) refunds += t.amount_cents;
    else spent += t.amount_cents;
  }
  return { spent, refunds, net: spent - refunds };
}

export function TotalsRow({ spent, refunds, net }: { spent: number; refunds: number; net: number }) {
  return (
    <div className="mb-4 grid grid-cols-3 gap-2">
      {[
        { label: "Gastos", value: formatBRL(spent) },
        { label: "Estornos", value: refunds ? `− ${formatBRL(refunds)}` : formatBRL(0) },
        { label: "Total", value: formatBRL(net), strong: true },
      ].map((s) => (
        <div key={s.label} className={cn("rounded-xl border p-3", s.strong && "border-primary/40 bg-primary/5")}>
          <p className="text-xs text-muted-foreground">{s.label}</p>
          <p className={cn("truncate text-sm font-semibold tabular-nums sm:text-base", s.strong && "text-primary")}>{s.value}</p>
        </div>
      ))}
    </div>
  );
}
