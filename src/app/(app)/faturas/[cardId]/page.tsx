import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReceiptText, SearchX, Upload } from "lucide-react";
import { SubHeader } from "@/components/bufunfa/page-header";
import { Section } from "@/components/bufunfa/section";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { MonthNav } from "@/components/bufunfa/month-nav";
import { TransactionFilters } from "@/components/bufunfa/transaction-filters";
import { TotalsRow, TransactionList, sumTransactions } from "@/components/bufunfa/transaction-list";
import { CategoryBreakdown, byCategory } from "@/components/bufunfa/category-breakdown";
import { buttonVariants } from "@/components/ui/button";
import { getCard, getCards, getCategories, getStatements, getTransactions } from "@/lib/data/queries";
import { creditReferenceMonth, formatDateBR, formatMonthBR, monthInputToISO, statementDates, todayISO } from "@/lib/dates";
import { buildHref, hasActiveFilters, toQueryFilters, type FilterParams } from "@/lib/filters";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Fatura" };

export default async function FaturaPage({ params, searchParams }: { params: Promise<{ cardId: string }>; searchParams: Promise<FilterParams> }) {
  const [{ cardId }, sp] = await Promise.all([params, searchParams]);
  const card = await getCard(cardId).catch(() => null);
  if (!card) notFound();

  const month = monthInputToISO(sp.mes ?? "") ?? creditReferenceMonth(todayISO(), card.closing_day, card.due_day);
  const filters = { ...toQueryFilters(sp), source: `card:${card.id}` };

  const [transactions, allInMonth, cards, categories, statements] = await Promise.all([
    getTransactions({ month, ...filters }),
    hasActiveFilters(sp) ? getTransactions({ month, source: `card:${card.id}` }) : null,
    getCards({ includeArchived: true }),
    getCategories(),
    getStatements(card.id),
  ]);

  const path = `/faturas/${card.id}`;
  const statement = statements.find((s) => s.reference_month === month);
  const { closing, due } = statementDates(month, card.closing_day, card.due_day);
  const totals = sumTransactions(transactions);
  const fullTotal = sumTransactions(allInMonth ?? transactions).net;
  const informed = statement?.total_cents ?? null;
  const filtered = hasActiveFilters(sp);

  const full = allInMonth ?? transactions;
  const breakdown = [
    { label: "Compras à vista", cents: full.filter((t) => !t.is_refund && !t.is_fee && !t.installment_number).reduce((a, t) => a + t.amount_cents, 0) },
    { label: "Parcelas", cents: full.filter((t) => !t.is_refund && !t.is_fee && t.installment_number).reduce((a, t) => a + t.amount_cents, 0) },
    { label: "Taxas", cents: full.filter((t) => !t.is_refund && t.is_fee).reduce((a, t) => a + t.amount_cents, 0) },
    { label: "Estornos", cents: full.filter((t) => t.is_refund).reduce((a, t) => a + t.amount_cents, 0), refund: true },
  ];
  const closed = closing < todayISO();

  return (
    <>
      <SubHeader
        backHref="/faturas"
        overline={
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: card.color }} aria-hidden />
            {card.name}
          </span>
        }
        title={`Fatura de ${formatMonthBR(month)}`}
        actions={
          <Link href="/importar" className={buttonVariants({ variant: "outline", size: "icon" })} aria-label="Importar fatura">
            <Upload aria-hidden />
          </Link>
        }
      />

      <MonthNav month={month} hrefFor={(mes) => buildHref(path, sp, { mes: mes === "todos" ? undefined : mes })} />

      <section className="mb-5 rounded-2xl border bg-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">{filtered ? "Total da fatura (sem filtros)" : "Total da fatura"}</p>
            <p className="valor mt-1 text-[34px] leading-none font-bold tracking-tighter">{formatBRL(fullTotal)}</p>
          </div>
          <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", closed ? "bg-muted text-foreground" : "bg-accent text-accent-foreground")}>
            {closed ? "Fechada" : "Aberta"}
          </span>
        </div>
        <p className="mt-2 text-[13px] text-muted-foreground">
          Fecha em {formatDateBR(closing)} · vence em {formatDateBR(due)}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-2">
          {breakdown.map((b) => (
            <div key={b.label} className="rounded-xl bg-muted px-3 py-2.5">
              <dt className="text-[13px] text-muted-foreground">{b.label}</dt>
              <dd className={cn("valor text-[15px] font-semibold", b.refund && b.cents > 0 && "text-success")}>
                {b.refund && b.cents > 0 ? `− ${formatBRL(b.cents)}` : formatBRL(b.cents)}
              </dd>
            </div>
          ))}
        </dl>
        {informed !== null && (
          <p className={cn("mt-3 text-[13px] font-medium", Math.abs(fullTotal - informed) <= 1 ? "text-success" : "text-warning-foreground dark:text-warning")}>
            Total informado na fatura: <span className="valor">{formatBRL(informed)}</span> ·{" "}
            {Math.abs(fullTotal - informed) <= 1 ? "confere com os lançamentos" : `diferença de ${formatBRL(Math.abs(fullTotal - informed))}`}
          </p>
        )}
      </section>

      <TransactionFilters action={path} sp={{ ...sp, mes: month.slice(0, 7) }} cards={cards} categories={categories} hideSource />
      {filtered && <TotalsRow count={transactions.length} {...totals} />}

      {transactions.length === 0 ? (
        filtered ? (
          <EmptyState icon={SearchX} title="Nada encontrado" description="Nenhum lançamento desta fatura bate com esses filtros." />
        ) : (
          <EmptyState
            icon={ReceiptText}
            title="Fatura vazia"
            description="Nenhum lançamento neste cartão neste mês. Importe a fatura ou lance um gasto no crédito."
          />
        )
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_22rem] lg:items-start">
          <TransactionList transactions={transactions} cards={cards} categories={categories} dateColumn />
          <Section title="Por categoria" className="lg:sticky lg:top-6">
            <CategoryBreakdown
              slices={byCategory(transactions, categories)}
              hrefFor={(id) => buildHref(path, { ...sp, mes: month.slice(0, 7) }, { categoria: id })}
            />
          </Section>
        </div>
      )}
    </>
  );
}
