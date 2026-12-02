import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { getCategories, getMerchantRules } from "@/lib/data/queries";
import { RuleForm } from "./rule-form";

export const metadata: Metadata = { title: "Minhas regras" };

export default async function RegrasPage() {
  const [rules, categories] = await Promise.all([getMerchantRules(), getCategories()]);

  return (
    <>
      <Link href="/categorias" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Categorias
      </Link>
      <PageHeader
        title="Minhas regras"
        description="Quando a descrição de um lançamento bate com uma regra, o Bufunfa troca o nome e a categoria sozinho na importação. As regras nascem das suas edições na revisão da fatura, e você pode criar as suas aqui."
      />

      <section className="mb-8 max-w-3xl rounded-xl border p-4">
        <h2 className="mb-3 text-sm font-semibold">Nova regra</h2>
        <RuleForm categories={categories} />
      </section>

      <h2 className="mb-3 text-sm font-semibold">
        {rules.length} {rules.length === 1 ? "regra" : "regras"}
      </h2>
      {rules.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Nenhuma regra ainda"
          description="Na revisão da importação, renomeie uma loja ou troque a categoria: a gente lembra para as próximas faturas."
        />
      ) : (
        <ul className="grid max-w-3xl gap-3">
          {rules.map((rule) => (
            <li key={rule.id} className="rounded-xl border p-4">
              <RuleForm rule={rule} categories={categories} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
