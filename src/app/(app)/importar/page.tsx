import type { Metadata } from "next";
import { PageHeader } from "@/components/bufunfa/page-header";
import { getCards, getCategories, getMerchantRules } from "@/lib/data/queries";
import { todayISO } from "@/lib/dates";
import { ImportWizard } from "./import-wizard";

export const metadata: Metadata = { title: "Importar" };

export default async function ImportarPage() {
  const [cards, categories, rules] = await Promise.all([getCards(), getCategories(), getMerchantRules()]);

  return (
    <>
      <PageHeader
        title="Importar fatura ou extrato"
        description="Fatura do cartão ou extrato da conta, em PDF (com ou sem senha), CSV ou OFX de qualquer banco. O arquivo é lido no seu aparelho e não fica guardado: só os itens que você confirmar."
      />
      {/* Sem cartão dá para importar extrato; a fatura pede um cartão (o próprio assistente avisa). */}
      <ImportWizard cards={cards} categories={categories} rules={rules} today={todayISO()} />
    </>
  );
}
