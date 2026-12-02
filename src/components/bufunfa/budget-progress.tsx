import Link from "next/link";
import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { CategoryIcon } from "@/components/bufunfa/category-badge";
import { formatBRL } from "@/lib/money";
import type { Category, Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

export type BudgetRow = { category: Category; budget: number; spent: number };

/** Gasto líquido do mês em cada categoria que tem orçamento. */
export function budgetRows(transactions: Transaction[], categories: Category[]): BudgetRow[] {
  const spent = new Map<string, number>();
  for (const t of transactions) {
    if (!t.category_id) continue;
    spent.set(t.category_id, (spent.get(t.category_id) ?? 0) + (t.is_refund ? -t.amount_cents : t.amount_cents));
  }
  return categories
    .filter((c) => c.monthly_budget_cents)
    .map((c) => ({ category: c, budget: c.monthly_budget_cents!, spent: Math.max(spent.get(c.id) ?? 0, 0) }))
    .sort((a, b) => b.spent / b.budget - a.spent / a.budget);
}

/** Situação com ícone + texto (a cor nunca é a única pista). */
function status(pct: number) {
  const cls = "size-3.5";
  if (pct > 100) return { label: "Estourou", icon: <CircleAlert className={cls} aria-hidden />, bar: "bg-destructive", text: "text-destructive" };
  if (pct >= 80)
    return { label: "Perto do limite", icon: <TriangleAlert className={cls} aria-hidden />, bar: "bg-amber-500", text: "text-amber-700 dark:text-amber-400" };
  return { label: "No ritmo", icon: <CircleCheck className={cls} aria-hidden />, bar: "bg-primary", text: "text-primary" };
}

export function BudgetProgress({ rows, hrefFor }: { rows: BudgetRow[]; hrefFor: (categoryId: string) => string }) {
  return (
    <ul className="grid gap-4">
      {rows.map(({ category, budget, spent }) => {
        // arredonda uma vez: o número mostrado e a situação sempre concordam
        const pct = Math.round((spent / budget) * 100);
        const s = status(pct);
        const left = budget - spent;
        return (
          <li key={category.id}>
            <Link href={hrefFor(category.id)} className="-mx-2 block rounded-lg px-2 py-1 transition-colors hover:bg-muted">
              <div className="mb-1 flex items-center gap-2 text-sm">
                <CategoryIcon color={category.color} icon={category.icon} className="size-7 [&_svg]:size-3.5" />
                <span className="min-w-0 flex-1 truncate font-medium">{category.name}</span>
                <span className="tabular-nums">
                  <strong>{formatBRL(spent)}</strong> <span className="text-muted-foreground">de {formatBRL(budget)}</span>
                </span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${category.name}: ${pct}% do orçamento`}
              >
                <div className={cn("h-full rounded-full", s.bar)} style={{ width: `${Math.min(pct, 100)}%` }} />
              </div>
              <p className={cn("mt-1 inline-flex items-center gap-1 text-xs", s.text)}>
                {s.icon}
                {s.label} · {pct}%
                <span className="text-muted-foreground">
                  {" "}
                  · {left >= 0 ? `sobram ${formatBRL(left)}` : `passou ${formatBRL(-left)}`}
                </span>
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
