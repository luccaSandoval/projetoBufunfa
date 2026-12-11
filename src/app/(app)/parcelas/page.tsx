import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, ChevronRight } from "lucide-react";
import { CategoryIcon } from "@/components/bufunfa/category-badge";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { PageHeader } from "@/components/bufunfa/page-header";
import { Section } from "@/components/bufunfa/section";
import { getCards, getCategories, getFutureInstallments } from "@/lib/data/queries";
import { formatMonthBR, formatMonthShortBR } from "@/lib/dates";
import { buildHref } from "@/lib/filters";
import { formatBRL } from "@/lib/money";
import { paymentMethodInfo } from "@/lib/payment-methods";

export const metadata: Metadata = { title: "Parcelas futuras" };

export default async function ParcelasPage() {
  const [{ totalCents, byMonth, plans }, cards, categories] = await Promise.all([getFutureInstallments(), getCards({ includeArchived: true }), getCategories()]);
  const cardsById = new Map(cards.map((c) => [c.id, c]));
  const categoriesById = new Map(categories.map((c) => [c.id, c]));

  const header = (
    <PageHeader title="Parcelas futuras" description="O que já está comprometido nos próximos meses com compras parceladas." />
  );

  if (plans.length === 0) {
    return (
      <>
        {header}
        <EmptyState
          icon={CalendarClock}
          title="Nenhuma parcela pela frente"
          description="Quando você lançar ou importar uma compra parcelada, as parcelas dos próximos meses aparecem aqui."
        />
      </>
    );
  }

  const first = byMonth[0];
  const last = byMonth.at(-1)!;
  const peak = Math.max(...byMonth.map((m) => m.cents), 1);

  return (
    <>
      {header}

      <div className="grid gap-4 md:gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="grid content-start gap-4 md:gap-6">
          <section className="rounded-3xl bg-hero p-5 text-hero-foreground md:p-6">
            <p className="text-sm font-medium text-hero-muted">Já comprometido</p>
            <p className="valor mt-1 text-[40px] leading-none font-bold tracking-tighter">{formatBRL(totalCents)}</p>
            <p className="mt-3 text-[15px] text-hero-muted">
              {plans.length} {plans.length === 1 ? "compra parcelada" : "compras parceladas"} até {formatMonthBR(last.month)}.
            </p>
            <div className="mt-5 rounded-2xl bg-white/10 p-4">
              <p className="text-[13px] text-hero-muted first-letter:uppercase">{formatMonthBR(first.month)}</p>
              <p className="valor mt-0.5 text-2xl font-bold">{formatBRL(first.cents)}</p>
              <p className="text-[13px] text-hero-muted">em parcelas já garantidas para o mês que vem</p>
            </div>
          </section>

          <Section title="Mês a mês">
            <ul className="grid gap-1">
              {byMonth.map((m) => (
                <li key={m.month}>
                  <Link
                    href={buildHref("/lancamentos", {}, { mes: m.month.slice(0, 7) })}
                    className="-mx-2 grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2 hover:bg-muted"
                  >
                    <span className="text-sm font-medium capitalize">{formatMonthShortBR(m.month)}</span>
                    <span className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max((m.cents / peak) * 100, m.cents > 0 ? 3 : 0)}%` }} />
                    </span>
                    <span className="valor text-right text-[15px] font-semibold">{formatBRL(m.cents)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        </div>

        <Section title="Compras parceladas" className="content-start">
          <ul className="grid gap-1">
            {plans.map((p) => {
              const c = p.categoryId ? categoriesById.get(p.categoryId) : undefined;
              const source = p.cardId ? (cardsById.get(p.cardId)?.name ?? "Cartão") : paymentMethodInfo(p.paymentMethod).label;
              const paid = p.nextNumber - 1;
              return (
                <li key={p.groupId}>
                  <Link
                    href={buildHref("/lancamentos", {}, { q: p.title })}
                    className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-muted"
                  >
                    <CategoryIcon color={c?.color} icon={c?.icon} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{p.title}</span>
                      <span className="block truncate text-[13px] text-muted-foreground">
                        {source} · até {formatMonthShortBR(p.lastMonth)}
                      </span>
                      {/* progresso da compra: parcelas já pagas */}
                      <span className="mt-1.5 flex items-center gap-2" aria-label={`${paid} de ${p.total} parcelas já passaram`}>
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <span className="block h-full rounded-full bg-primary/60" style={{ width: `${(paid / p.total) * 100}%` }} />
                        </span>
                        <span className="valor text-xs text-muted-foreground">
                          {paid}/{p.total}
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="valor block text-[15px] font-semibold">{formatBRL(p.remainingCents)}</span>
                      <span className="valor block text-xs text-muted-foreground">
                        {p.remaining} × {formatBRL(p.perInstallmentCents)}
                      </span>
                    </span>
                    <ChevronRight className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Section>
      </div>
    </>
  );
}
