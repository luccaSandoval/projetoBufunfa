import Link from "next/link";
import { CategoryIcon } from "@/components/bufunfa/category-badge";
import { formatBRL } from "@/lib/money";
import type { Category, Transaction } from "@/lib/types";

type Slice = { id: string; name: string; color: string; icon: string; cents: number };

/** Total líquido por categoria (estornos abatem da categoria), do maior para o menor. */
export function byCategory(transactions: Transaction[], categories: Category[]): Slice[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, number>();
  for (const t of transactions) {
    const key = t.category_id && byId.has(t.category_id) ? t.category_id : "none";
    totals.set(key, (totals.get(key) ?? 0) + (t.is_refund ? -t.amount_cents : t.amount_cents));
  }
  return [...totals.entries()]
    .filter(([, cents]) => cents > 0)
    .map(([id, cents]) => {
      const c = byId.get(id);
      return { id, cents, name: c?.name ?? "Sem categoria", color: c?.color ?? "#94a3b8", icon: c?.icon ?? "tag" };
    })
    .sort((a, b) => b.cents - a.cents);
}

/**
 * Barras horizontais ordenadas: comparar tamanhos é mais fácil em barras do que em pizza.
 * O nome fica escrito em cada linha, então a cor nunca é a única pista.
 */
export function CategoryBreakdown({ slices, hrefFor }: { slices: Slice[]; hrefFor?: (categoryId: string) => string }) {
  const total = slices.reduce((s, x) => s + x.cents, 0);
  const max = slices[0]?.cents ?? 0;
  if (!total) return <p className="text-sm text-muted-foreground">Nenhum gasto neste período.</p>;

  return (
    <ul className="grid gap-3">
      {slices.map((s) => {
        const pct = (s.cents / total) * 100;
        const content = (
          <>
            <div className="mb-1 flex items-center gap-2 text-sm">
              <CategoryIcon color={s.color} icon={s.icon} className="size-7 [&_svg]:size-3.5" />
              <span className="min-w-0 flex-1 truncate font-medium">{s.name}</span>
              <span className="tabular-nums text-muted-foreground">{pct.toLocaleString("pt-BR", { maximumFractionDigits: pct < 10 ? 1 : 0 })}%</span>
              <span className="w-24 text-right font-semibold tabular-nums">{formatBRL(s.cents)}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full" style={{ width: `${Math.max((s.cents / max) * 100, 1.5)}%`, backgroundColor: s.color }} />
            </div>
          </>
        );
        return (
          <li key={s.id}>
            {hrefFor ? (
              <Link href={hrefFor(s.id)} className="-mx-2 block rounded-lg px-2 py-1 transition-colors hover:bg-muted" title={`Ver lançamentos de ${s.name}`}>
                {content}
              </Link>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ul>
  );
}
