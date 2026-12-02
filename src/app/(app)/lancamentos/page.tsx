import type { Metadata } from "next";
import Link from "next/link";
import { ListOrdered, Plus, SearchX } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { MonthNav } from "@/components/bufunfa/month-nav";
import { TransactionFilters } from "@/components/bufunfa/transaction-filters";
import { TotalsRow, TransactionList, sumTransactions } from "@/components/bufunfa/transaction-list";
import { buttonVariants } from "@/components/ui/button";
import { getCards, getCategories, getTransactions } from "@/lib/data/queries";
import { buildHref, hasActiveFilters, monthFromParams, toQueryFilters, type FilterParams } from "@/lib/filters";

export const metadata: Metadata = { title: "Lançamentos" };

type SearchParams = FilterParams & { salvo?: string; excluido?: string; importado?: string };

export default async function LancamentosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const month = monthFromParams(sp);

  const [transactions, cards, categories] = await Promise.all([
    getTransactions({ month, ...toQueryFilters(sp) }),
    getCards({ includeArchived: true }),
    getCategories(),
  ]);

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

      <MonthNav month={month} allowAll hrefFor={(mes) => buildHref("/lancamentos", sp, { mes })} />
      <TransactionFilters action="/lancamentos" sp={sp} cards={cards} categories={categories} />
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
