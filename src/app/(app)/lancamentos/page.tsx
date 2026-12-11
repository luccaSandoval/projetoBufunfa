import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowDownUp, ArrowUp, ChevronRight, Copy, ListOrdered, Plus, SearchX, Upload } from "lucide-react";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { TransactionFilters } from "@/components/bufunfa/transaction-filters";
import { TotalsRow, TransactionList, sumTransactions } from "@/components/bufunfa/transaction-list";
import { buttonVariants } from "@/components/ui/button";
import { getCards, getCategories, getTransactions } from "@/lib/data/queries";
import { findDuplicates } from "@/lib/duplicates";
import {
  SORT_OPTIONS,
  SORT_TOGGLES,
  buildHref,
  dateRangeFromParams,
  hasActiveFilters,
  optionalMonthFromParams,
  sortFromParams,
  sortTransactions,
  toQueryFilters,
  type FilterParams,
} from "@/lib/filters";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Lançamentos" };

type SearchParams = FilterParams & { salvo?: string; excluido?: string; importado?: string };

export default async function LancamentosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  // A página é a lista geral: sem mês escolhido nos filtros, mostra todos
  const month = optionalMonthFromParams(sp);
  const range = dateRangeFromParams(sp);

  const [fetched, cards, categories] = await Promise.all([
    getTransactions({ month, ...range, ...toQueryFilters(sp) }),
    getCards({ includeArchived: true }),
    getCategories(),
  ]);

  // "Possíveis duplicados": mesmo valor, data, tipo e parcela dentro do que foi buscado
  const onlyDuplicates = sp.situacao === "duplicados";
  const duplicates = findDuplicates(fetched);
  const order = sortFromParams(sp);
  const transactions = sortTransactions(onlyDuplicates ? duplicates : fetched, order);

  const hasFilters = hasActiveFilters(sp) || Boolean(month || range.fromDate || range.toDate);
  const totals = sumTransactions(transactions);

  const newButton = (
    <Link href="/lancamentos/novo" className={buttonVariants({ size: "lg" })}>
      <Plus aria-hidden /> Novo lançamento
    </Link>
  );
  const importButton = (
    <Link href="/importar" className={buttonVariants({ variant: "outline" })}>
      <Upload aria-hidden /> Importar
    </Link>
  );

  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-3 md:mb-6">
        <h1 className="text-[28px] leading-tight font-bold tracking-tight">Lançamentos</h1>
        {importButton}
      </div>

      {sp.salvo && (
        <div className="mb-4">
          <FormAlert variant="success">
            {Number(sp.salvo) > 1 ? `Compra parcelada salva: ${sp.salvo} parcelas lançadas.` : "Lançamento salvo. Bufunfa sob controle!"}
          </FormAlert>
        </div>
      )}
      {sp.importado && (
        <div className="mb-4">
          <FormAlert variant="success">Fatura importada: {sp.importado} lançamento(s) salvos. Bufunfa sob controle!</FormAlert>
        </div>
      )}
      {sp.excluido && (
        <div className="mb-4">
          <FormAlert variant="info">Lançamento excluído.</FormAlert>
        </div>
      )}

      {!onlyDuplicates && duplicates.length > 0 && (
        <Link
          href={buildHref("/lancamentos", sp, { situacao: "duplicados" })}
          className="mb-4 flex min-h-12 items-center gap-3 rounded-2xl border border-warning-border bg-warning-surface px-4 py-3 text-sm text-warning-foreground transition-colors hover:brightness-[0.98]"
        >
          <Copy className="size-5 shrink-0 text-warning" aria-hidden />
          <span className="flex-1">
            {duplicates.length} lançamentos parecem duplicados (mesma data e valor).
          </span>
          <span className="inline-flex shrink-0 items-center font-semibold">
            Revisar <ChevronRight className="size-4" aria-hidden />
          </span>
        </Link>
      )}
      {onlyDuplicates && (
        <div className="mb-4">
          <FormAlert variant="info">
            Mostrando só os lançamentos com mesma data, valor e parcela. Abra o que estiver sobrando e exclua.
          </FormAlert>
        </div>
      )}

      <TransactionFilters action="/lancamentos" sp={sp} cards={cards} categories={categories} dateFilter allowDuplicates />
      <TotalsRow count={transactions.length} {...totals} />

      {transactions.length > 1 && (
        <nav aria-label="Ordenar lançamentos" className="mb-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
            <ArrowDownUp className="size-4" aria-hidden /> Ordenar:
          </span>
          {/* Cada botão tem duas ordens: clicar de novo no ativo inverte */}
          {SORT_TOGGLES.map((t) => {
            const active = order === t.first || order === t.second;
            const next = active && order === t.first ? t.second : t.first;
            const label = SORT_OPTIONS.find((o) => o.value === order)?.label;
            const Arrow = order === "recentes" || order === "maior" ? ArrowDown : ArrowUp;
            return (
              <Link
                key={t.key}
                href={buildHref("/lancamentos", sp, { ordem: next === "recentes" ? undefined : next })}
                aria-current={active ? "true" : undefined}
                title={active ? `Clique para ${SORT_OPTIONS.find((o) => o.value === next)?.label.toLowerCase()}` : undefined}
                className={cn(
                  "inline-flex h-9 items-center gap-1 rounded-full border bg-card px-3.5 text-[13px] font-medium transition-colors hover:bg-muted",
                  active && "border-primary bg-accent text-accent-foreground hover:bg-accent",
                )}
              >
                {active ? label : t.label}
                {active && <Arrow className="size-3.5" aria-hidden />}
              </Link>
            );
          })}
        </nav>
      )}

      {transactions.length === 0 ? (
        hasFilters ? (
          <EmptyState icon={SearchX} title="Nada encontrado" description="Nenhum lançamento bate com esses filtros. Tente afrouxar um pouco." />
        ) : (
          <EmptyState
            icon={ListOrdered}
            title="Nenhum lançamento ainda"
            description="Sua bufunfa está quietinha por aqui. Lance um gasto à vista ou parcelado."
            action={newButton}
          />
        )
      ) : (
        <TransactionList transactions={transactions} cards={cards} categories={categories} groupByDate={order === "recentes" || order === "antigos"} />
      )}
    </>
  );
}
