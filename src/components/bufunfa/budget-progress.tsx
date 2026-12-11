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
function status(pct: number, left: number) {
  const cls = "size-4 shrink-0";
  if (left < 0)
    return { text: `Passou ${formatBRL(-left)} do limite`, icon: <CircleAlert className={cls} aria-hidden />, bar: "bg-destructive", tone: "text-danger-foreground" };
  if (pct >= 90)
    return { text: `Quase lá: sobram ${formatBRL(left)}`, icon: <TriangleAlert className={cls} aria-hidden />, bar: "bg-warning", tone: "text-warning-foreground dark:text-warning" };
  return { text: `Sobram ${formatBRL(left)}`, icon: <CircleCheck className={cls} aria-hidden />, bar: "bg-primary", tone: "text-success" };
}

export function BudgetProgress({ rows, hrefFor }: { rows: BudgetRow[]; hrefFor: (categoryId: string) => string }) {
  return (
    <ul className="grid gap-3">
      {rows.map(({ category, budget, spent }) => {
        // arredonda uma vez: o número mostrado e a situação sempre concordam
        const pct = Math.round((spent / budget) * 100);
        const left = budget - spent;
        const s = status(pct, left);
        return (
          <li key={category.id}>
            <Link href={hrefFor(category.id)} className="-mx-2 block rounded-xl px-2 py-2 transition-colors hover:bg-muted">
              <div className="mb-2 flex items-center gap-3">
                <CategoryIcon color={category.color} icon={category.icon} className="size-9 rounded-[10px] [&_svg]:size-4" />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{category.name}</span>
                <span className="valor flex shrink-0 flex-col items-end text-[13px] text-muted-foreground sm:block">
                  <strong className="text-[15px] font-semibold text-foreground">{formatBRL(spent)}</strong>
                  <span> de {formatBRL(budget)}</span>
                </span>
              </div>
              <div
                className="h-2.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${category.name}: ${pct}% do orçamento`}
              >
                <div className={cn("h-full rounded-full", s.bar)} style={{ width: `${Math.min(pct, 100)}%` }} />
              </div>
              <p className={cn("mt-1.5 flex items-center gap-1.5 text-[13px] font-medium", s.tone)}>
                {s.icon}
                {s.text}
                <span className="valor ml-auto font-normal text-muted-foreground">{pct}%</span>
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
