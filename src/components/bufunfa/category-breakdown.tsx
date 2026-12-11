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
 * Barra horizontal segmentada (proporção de cada categoria) e a lista com ícone, nome, % e valor.
 * O nome fica escrito em cada linha, então a cor nunca é a única pista.
 */
export function CategoryBreakdown({ slices, hrefFor, limit }: { slices: Slice[]; hrefFor?: (categoryId: string) => string; limit?: number }) {
  const total = slices.reduce((s, x) => s + x.cents, 0);
  if (!total) return <p className="text-[15px] text-muted-foreground">Nenhum gasto neste período.</p>;
  const shown = limit ? slices.slice(0, limit) : slices;

  return (
    <div className="grid gap-4">
      <div className="flex h-3 gap-[3px]" aria-hidden>
        {slices.map((s) => (
          <span key={s.id} className="h-full min-w-1.5 rounded-full" style={{ flexGrow: s.cents, backgroundColor: s.color }} />
        ))}
      </div>
      <ul className="grid gap-1">
        {shown.map((s) => {
          const pct = (s.cents / total) * 100;
          const content = (
            <>
              <CategoryIcon color={s.color} icon={s.icon} className="size-9 rounded-[10px] [&_svg]:size-4" />
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{s.name}</span>
              <span className="valor text-[13px] text-muted-foreground">
                {pct.toLocaleString("pt-BR", { maximumFractionDigits: pct < 10 ? 1 : 0 })}%
              </span>
              <span className="valor w-28 text-right text-[15px] font-semibold">{formatBRL(s.cents)}</span>
            </>
          );
          const row = "-mx-2 flex min-h-12 items-center gap-3 rounded-xl px-2 py-1";
          return (
            <li key={s.id}>
              {hrefFor ? (
                <Link href={hrefFor(s.id)} className={`${row} transition-colors hover:bg-muted`} title={`Ver lançamentos de ${s.name}`}>
                  {content}
                </Link>
              ) : (
                <div className={row}>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
