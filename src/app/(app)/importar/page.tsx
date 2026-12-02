import type { Metadata } from "next";
import Link from "next/link";
import { CreditCard, Plus } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { getCards, getCategories, getMerchantRules } from "@/lib/data/queries";
import { todayISO } from "@/lib/dates";
import { ImportWizard } from "./import-wizard";

export const metadata: Metadata = { title: "Importar fatura" };

export default async function ImportarPage() {
  const [cards, categories, rules] = await Promise.all([getCards(), getCategories(), getMerchantRules()]);

  return (
    <>
      <PageHeader
        title="Importar fatura"
        description="PDF (com ou sem senha), CSV ou OFX de qualquer banco. O arquivo é lido no seu aparelho e não fica guardado: só os itens que você confirmar."
      />
      {cards.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="Cadastre um cartão primeiro"
          description="A fatura importada fica ligada a um cartão, com fechamento e vencimento."
          action={
            <Link href="/cartoes/novo" className={buttonVariants()}>
              <Plus aria-hidden /> Novo cartão
            </Link>
          }
        />
      ) : (
        <ImportWizard cards={cards} categories={categories} rules={rules} today={todayISO()} />
      )}
    </>
  );
}
