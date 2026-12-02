import type { Metadata } from "next";
import { PageHeader } from "@/components/bufunfa/page-header";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { getCards, getCategories } from "@/lib/data/queries";
import { TransactionForm } from "../transaction-form";

export const metadata: Metadata = { title: "Novo lançamento" };

export default async function NovoLancamentoPage({ searchParams }: { searchParams: Promise<{ salvo?: string }> }) {
  const [{ salvo }, cards, categories] = await Promise.all([searchParams, getCards(), getCategories()]);

  return (
    <>
      <PageHeader title="Novo lançamento" description="À vista ou parcelado, no cartão, Pix, débito ou dinheiro." />
      {salvo && (
        <div className="mb-5 max-w-xl">
          <FormAlert variant="success">Lançamento salvo! Bora pro próximo.</FormAlert>
        </div>
      )}
      <TransactionForm key={salvo ?? "novo"} cards={cards} categories={categories} />
    </>
  );
}
