import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Plus, Sparkles, Tags } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { CategoryIcon } from "@/components/bufunfa/category-badge";
import { buttonVariants } from "@/components/ui/button";
import { getCategories, getMerchantRules } from "@/lib/data/queries";
import { formatBRL } from "@/lib/money";

export const metadata: Metadata = { title: "Categorias" };

export default async function CategoriasPage() {
  const [categories, rules] = await Promise.all([getCategories(), getMerchantRules()]);
  const newButton = (
    <Link href="/categorias/nova" className={buttonVariants()}>
      <Plus aria-hidden /> Nova
    </Link>
  );

  return (
    <>
      <PageHeader title="Categorias" actions={newButton} />
      <div className="mx-auto grid w-full max-w-2xl gap-5">
        <Link href="/categorias/regras" className="flex items-center gap-4 rounded-2xl bg-hero p-5 text-hero-foreground transition-[filter] hover:brightness-110">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/12">
            <Sparkles className="size-6" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-semibold">Minhas regras</span>
            <span className="block text-[13px] text-hero-muted">
              {rules.length > 0
                ? `${rules.length} ${rules.length === 1 ? "regra ativa, aprendida" : "regras ativas, aprendidas"} com você`
                : "Renomeie estabelecimentos e categorize sozinho"}
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0" aria-hidden />
        </Link>

        {categories.length === 0 ? (
          <EmptyState icon={Tags} title="Nenhuma categoria" description="Crie categorias para organizar seus gastos." action={newButton} />
        ) : (
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/categorias/${c.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60">
                  <CategoryIcon color={c.color} icon={c.icon} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{c.name}</span>
                    <span className="block text-[13px] text-muted-foreground">
                      {c.monthly_budget_cents ? <>Orçamento <span className="valor">{formatBRL(c.monthly_budget_cents)}</span></> : "Sem orçamento"}
                    </span>
                  </span>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
