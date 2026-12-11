import type { Metadata } from "next";
import { SubHeader } from "@/components/bufunfa/page-header";
import { getCards, getCategories, getMerchantRules } from "@/lib/data/queries";
import { todayISO } from "@/lib/dates";
import { ImportWizard } from "./import-wizard";

export const metadata: Metadata = { title: "Importar" };

export default async function ImportarPage() {
  const [cards, categories, rules] = await Promise.all([getCards(), getCategories(), getMerchantRules()]);

  return (
    <>
      <div className="mx-auto max-w-3xl">
        <SubHeader kind="close" backHref="/lancamentos" title="Importar fatura ou extrato" />
      </div>
      {/* Sem cartão dá para importar extrato; a fatura pede um cartão (o próprio assistente avisa). */}
      <ImportWizard cards={cards} categories={categories} rules={rules} today={todayISO()} />
    </>
  );
}
