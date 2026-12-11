import type { Metadata } from "next";
import { SubHeader } from "@/components/bufunfa/page-header";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { getCards, getCategories } from "@/lib/data/queries";
import { TransactionForm } from "../transaction-form";

export const metadata: Metadata = { title: "Novo lançamento" };

export default async function NovoLancamentoPage({ searchParams }: { searchParams: Promise<{ salvo?: string }> }) {
  const [{ salvo }, cards, categories] = await Promise.all([searchParams, getCards(), getCategories()]);

  return (
    <>
      <div className="mx-auto max-w-2xl">
        <SubHeader kind="close" backHref="/lancamentos" title="Novo lançamento" />
      </div>
      {salvo && (
        <div className="mx-auto mb-4 max-w-2xl">
          <FormAlert variant="success">Lançamento salvo! Bora pro próximo.</FormAlert>
        </div>
      )}
      <TransactionForm key={salvo ?? "novo"} cards={cards} categories={categories} />
    </>
  );
}
