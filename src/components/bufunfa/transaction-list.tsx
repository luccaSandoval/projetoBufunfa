import Link from "next/link";
import { Percent, TriangleAlert, Undo2 } from "lucide-react";
import { CategoryIcon } from "@/components/bufunfa/category-badge";
import { CategoryQuickSelect } from "@/components/bufunfa/category-quick-select";
import { formatDateBR, formatDayHeadingBR, formatDayShortBR } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { paymentMethodInfo } from "@/lib/payment-methods";
import { signedAmount, transactionTitle, type Card, type Category, type Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

function sourceLabel(t: Transaction, cardsById: Map<string, Card>) {
  if (t.payment_method === "credito" && t.card_id) return cardsById.get(t.card_id)?.name ?? "Cartão";
  return paymentMethodInfo(t.payment_method).label;
}

/** Ícone da linha: estorno e taxa têm ícone próprio; os demais, o da categoria. */
function RowIcon({ t, category }: { t: Transaction; category?: Category }) {
  if (t.is_refund)
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-success">
        <Undo2 className="size-[18px]" aria-hidden />
      </span>
    );
  if (t.is_fee)
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <Percent className="size-[18px]" aria-hidden />
      </span>
    );
  return <CategoryIcon color={category?.color} icon={category?.icon} />;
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
  dateColumn,
}: {
  t: Transaction;
  category?: Category;
  categories: Category[];
  source: string;
  /** Mostra a data na linha (quando a lista não está agrupada por dia). */
  showDate?: boolean;
  /** Data numa coluna à esquerda ("09 / dez"), como no detalhe da fatura. */
  dateColumn?: boolean;
}) {
  const amount = signedAmount(t);
  const flagged = t.review_status !== "ok";
  const day = formatDayShortBR(t.purchase_date);
  return (
    <li className={cn("relative flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60", flagged && "bg-warning-surface hover:bg-warning-surface")}>
      {dateColumn && (
        <span className="w-9 shrink-0 text-center leading-tight" aria-hidden>
          <span className="valor block text-[15px] font-semibold">{day.day}</span>
          <span className="block text-xs text-muted-foreground">{day.month}</span>
        </span>
      )}
      <RowIcon t={t} category={category} />
      <div className="min-w-0 flex-1">
        <Link href={`/lancamentos/${t.id}`} className="block truncate text-[15px] font-medium after:absolute after:inset-0 after:content-['']">
          {transactionTitle(t)}
        </Link>
        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-muted-foreground">
          {flagged && (
            <span className="inline-flex items-center gap-1 font-semibold text-warning-foreground">
              <TriangleAlert className="size-3.5" aria-hidden />
              {t.review_status === "contestado" ? "Contestado" : "Não reconhecido"}
            </span>
          )}
          <CategoryQuickSelect transactionId={t.id} categoryId={t.category_id} categories={categories} className="relative z-10" />
          <span className="truncate">
            {(showDate || flagged) && !dateColumn && <>{formatDateBR(t.purchase_date)} · </>}
            {source}
            {t.is_refund && <> · estorno</>}
            {t.is_fee && <> · taxa</>}
          </span>
        </div>
      </div>
      <div className="shrink-0 text-right">
        <span className={cn("valor block text-[15px] font-semibold", amount < 0 && "text-success")}>
          {amount < 0 ? `+ ${formatBRL(-amount)}` : formatBRL(amount)}
        </span>
        {t.installment_number && (
          <span className="block text-xs text-muted-foreground">
            parcela {t.installment_number}
            {dateColumn ? " de " : "/"}
            {t.installment_total}
          </span>
        )}
      </div>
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
  dateColumn,
}: {
  transactions: Transaction[];
  cards: Card[];
  categories: Category[];
  groupByDate?: boolean;
  /** Uma lista só, com a data numa coluna à esquerda (detalhe da fatura). */
  dateColumn?: boolean;
}) {
  const cardsById = new Map(cards.map((c) => [c.id, c]));
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const row = (t: Transaction, extra: { showDate?: boolean; dateColumn?: boolean } = {}) => (
    <TransactionRow
      key={t.id}
      t={t}
      category={t.category_id ? categoriesById.get(t.category_id) : undefined}
      categories={categories}
      source={sourceLabel(t, cardsById)}
      {...extra}
    />
  );

  if (!groupByDate || dateColumn) {
    return (
      <ul className="min-w-0 divide-y overflow-hidden rounded-2xl border bg-card">
        {transactions.map((t) => row(t, dateColumn ? { dateColumn: true } : { showDate: true }))}
      </ul>
    );
  }

  const byDate = new Map<string, Transaction[]>();
  for (const t of transactions) byDate.set(t.purchase_date, [...(byDate.get(t.purchase_date) ?? []), t]);

  return (
    <div className="grid min-w-0 gap-5">
      {[...byDate.entries()].map(([date, items]) => (
        <section key={date} className="min-w-0">
          <h3 className="mb-2 px-1 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">{formatDayHeadingBR(date)}</h3>
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">{items.map((t) => row(t))}</ul>
        </section>
      ))}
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

/** Linha de resumo: quantidade de lançamentos e o total (com gastos e estornos embaixo). */
export function TotalsRow({ count, spent, refunds, net }: { count: number; spent: number; refunds: number; net: number }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3 px-1">
      <p className="text-[15px] font-medium text-muted-foreground">
        {count} {count === 1 ? "lançamento" : "lançamentos"}
      </p>
      <div className="text-right">
        <p className="valor text-lg font-bold">{formatBRL(net)}</p>
        {refunds > 0 && (
          <p className="valor text-xs text-muted-foreground">
            {formatBRL(spent)} em gastos · <span className="text-success">− {formatBRL(refunds)}</span> em estornos
          </p>
        )}
      </div>
    </div>
  );
}
