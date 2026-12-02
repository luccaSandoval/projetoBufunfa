import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileUp, ListOrdered, SearchX } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { MonthNav } from "@/components/bufunfa/month-nav";
import { TransactionFilters } from "@/components/bufunfa/transaction-filters";
import { TotalsRow, TransactionList, sumTransactions } from "@/components/bufunfa/transaction-list";
import { CategoryBreakdown, byCategory } from "@/components/bufunfa/category-breakdown";
import { buttonVariants } from "@/components/ui/button";
import { getCard, getCards, getCategories, getStatements, getTransactions } from "@/lib/data/queries";
import { creditReferenceMonth, formatDateBR, monthInputToISO, statementDates, todayISO } from "@/lib/dates";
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

  return (
    <>
      <Link href="/faturas" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Faturas
      </Link>
      <PageHeader
        title={card.name}
        description={`Fecha em ${formatDateBR(closing)} · vence em ${formatDateBR(due)}`}
        actions={
          <Link href="/importar" className={buttonVariants({ variant: "outline" })}>
            <FileUp aria-hidden /> Importar
          </Link>
        }
      />

      <MonthNav month={month} hrefFor={(mes) => buildHref(path, sp, { mes: mes === "todos" ? undefined : mes })} />

      {informed !== null && (
        <div
          className={cn(
            "mb-4 rounded-xl border p-3 text-sm",
            Math.abs(fullTotal - informed) <= 1 ? "border-primary/40 bg-primary/5" : "border-amber-500/40 bg-amber-500/5",
          )}
        >
          Total informado na fatura: <strong className="tabular-nums">{formatBRL(informed)}</strong> ·{" "}
          {Math.abs(fullTotal - informed) <= 1 ? (
            <span className="text-primary">confere com os lançamentos</span>
          ) : (
            <span className="text-amber-700 dark:text-amber-400">diferença de {formatBRL(Math.abs(fullTotal - informed))}</span>
          )}
        </div>
      )}

      <TransactionFilters action={path} sp={{ ...sp, mes: month.slice(0, 7) }} cards={cards} categories={categories} hideSource />
      <TotalsRow {...totals} />

      {transactions.length === 0 ? (
        filtered ? (
          <EmptyState icon={SearchX} title="Nada encontrado" description="Nenhum lançamento desta fatura bate com esses filtros." />
        ) : (
          <EmptyState
            icon={ListOrdered}
            title="Fatura vazia"
            description="Nenhum lançamento neste cartão neste mês. Importe a fatura ou lance um gasto no crédito."
          />
        )
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
          <TransactionList transactions={transactions} cards={cards} categories={categories} />
          <section className="rounded-xl border p-4 lg:sticky lg:top-6">
            <h2 className="mb-3 text-sm font-semibold">Por categoria</h2>
            <CategoryBreakdown
              slices={byCategory(transactions, categories)}
              hrefFor={(id) => buildHref(path, { ...sp, mes: month.slice(0, 7) }, { categoria: id })}
            />
          </section>
        </div>
      )}
    </>
  );
}
