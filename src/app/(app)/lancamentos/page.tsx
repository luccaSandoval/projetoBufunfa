import type { Metadata } from "next";
import Link from "next/link";
import { Copy, ListOrdered, Plus, SearchX } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { MonthNav } from "@/components/bufunfa/month-nav";
import { TransactionFilters } from "@/components/bufunfa/transaction-filters";
import { TotalsRow, TransactionList, sumTransactions } from "@/components/bufunfa/transaction-list";
import { buttonVariants } from "@/components/ui/button";
import { getCards, getCategories, getTransactions } from "@/lib/data/queries";
import { findDuplicates } from "@/lib/duplicates";
import { buildHref, hasActiveFilters, monthFromParams, toQueryFilters, type FilterParams } from "@/lib/filters";

export const metadata: Metadata = { title: "Lançamentos" };

type SearchParams = FilterParams & { salvo?: string; excluido?: string; importado?: string };

export default async function LancamentosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const month = monthFromParams(sp);

  const [fetched, cards, categories] = await Promise.all([
    getTransactions({ month, ...toQueryFilters(sp) }),
    getCards({ includeArchived: true }),
    getCategories(),
  ]);

  // "Possíveis duplicados": mesmo valor, data, tipo e parcela dentro do que foi buscado
  const onlyDuplicates = sp.situacao === "duplicados";
  const duplicates = findDuplicates(fetched);
  const transactions = onlyDuplicates ? duplicates : fetched;

  const hasFilters = hasActiveFilters(sp);
  const totals = sumTransactions(transactions);

  const newButton = (
    <Link href="/lancamentos/novo" className={buttonVariants()}>
      <Plus aria-hidden /> Novo lançamento
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Lançamentos"
        description="A conta geral: tudo o que você gastou, em qualquer cartão, Pix, débito ou dinheiro."
        actions={newButton}
      />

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
          className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-900 transition-colors hover:bg-amber-500/15 dark:text-amber-200"
        >
          <Copy className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            {duplicates.length} lançamentos parecem duplicados (mesma data e valor).
          </span>
          <span className="shrink-0 font-medium underline-offset-2 hover:underline">Revisar</span>
        </Link>
      )}
      {onlyDuplicates && (
        <div className="mb-4">
          <FormAlert variant="info">
            Mostrando só os lançamentos com mesma data, valor e parcela. Abra o que estiver sobrando e exclua.
          </FormAlert>
        </div>
      )}

      <MonthNav month={month} allowAll hrefFor={(mes) => buildHref("/lancamentos", sp, { mes })} />
      <TransactionFilters action="/lancamentos" sp={sp} cards={cards} categories={categories} allowDuplicates />
      <TotalsRow {...totals} />

      {transactions.length === 0 ? (
        hasFilters ? (
          <EmptyState icon={SearchX} title="Nada encontrado" description="Nenhum lançamento bate com esses filtros. Tente afrouxar um pouco." />
        ) : (
          <EmptyState
            icon={ListOrdered}
            title="Nenhum lançamento neste mês"
            description="Sua bufunfa está quietinha por aqui. Lance um gasto à vista ou parcelado."
            action={newButton}
          />
        )
      ) : (
        <TransactionList transactions={transactions} cards={cards} categories={categories} />
      )}
    </>
  );
}
