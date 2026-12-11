import type { Metadata } from "next";
import { SubHeader } from "@/components/bufunfa/page-header";
import { getCategories, getMerchantRules } from "@/lib/data/queries";
import { RulesList } from "./rules-list";

export const metadata: Metadata = { title: "Minhas regras" };

export default async function RegrasPage() {
  const [rules, categories] = await Promise.all([getMerchantRules(), getCategories()]);

  return (
    <div className="mx-auto grid w-full max-w-2xl">
      <SubHeader backHref="/categorias" title="Minhas regras" />
      <p className="mb-5 text-[15px] text-muted-foreground">
        Quando a descrição de um lançamento bate com uma regra, o Bufunfa troca o nome e a categoria sozinho na importação. As regras nascem das
        suas edições na conferência da fatura, e você pode criar as suas aqui.
      </p>
      <RulesList rules={rules} categories={categories} />
    </div>
  );
}
