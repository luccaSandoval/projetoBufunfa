import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Plus, Sparkles, Tags } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { CategoryIcon } from "@/components/bufunfa/category-badge";
import { buttonVariants } from "@/components/ui/button";
import { getCategories } from "@/lib/data/queries";
import { formatBRL } from "@/lib/money";

export const metadata: Metadata = { title: "Categorias" };

export default async function CategoriasPage() {
  const categories = await getCategories();
  const newButton = (
    <Link href="/categorias/nova" className={buttonVariants()}>
      <Plus aria-hidden /> Nova categoria
    </Link>
  );
  const rulesButton = (
    <Link href="/categorias/regras" className={buttonVariants({ variant: "outline" })}>
      <Sparkles aria-hidden /> Minhas regras
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Categorias"
        description="Organize seus gastos do seu jeito: cor, ícone, nome e orçamento do mês."
        actions={
          <>
            {rulesButton}
            {newButton}
          </>
        }
      />
      {categories.length === 0 ? (
        <EmptyState icon={Tags} title="Nenhuma categoria" description="Crie categorias para organizar seus gastos." action={newButton} />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {categories.map((c) => (
            <li key={c.id}>
              <Link href={`/categorias/${c.id}`} className="flex items-center gap-3 rounded-xl border p-3 transition-colors hover:bg-muted">
                <CategoryIcon color={c.color} icon={c.icon} />
                <span className="flex-1">
                  <span className="block font-medium">{c.name}</span>
                  {c.monthly_budget_cents && (
                    <span className="block text-xs text-muted-foreground">orçamento de {formatBRL(c.monthly_budget_cents)}/mês</span>
                  )}
                </span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
