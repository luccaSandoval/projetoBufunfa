import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Info, Repeat, TrendingUp } from "lucide-react";
import { CategoryIcon } from "@/components/bufunfa/category-badge";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { PageHeader } from "@/components/bufunfa/page-header";
import { Section } from "@/components/bufunfa/section";
import { monthlySubscriptionCents, SUBSCRIPTION_WINDOW_MONTHS, type Subscription } from "@/lib/commitments";
import { getCards, getCategories, getSubscriptions } from "@/lib/data/queries";
import { formatDateBR, formatMonthShortBR } from "@/lib/dates";
import { buildHref } from "@/lib/filters";
import { formatBRL } from "@/lib/money";
import { paymentMethodInfo } from "@/lib/payment-methods";
import type { Card, Category } from "@/lib/types";

export const metadata: Metadata = { title: "Assinaturas" };

const NOTE = `Achamos as assinaturas pelos gastos que se repetem com o mesmo valor, uma vez por mês, nos últimos ${SUBSCRIPTION_WINDOW_MONTHS} meses. Cobranças anuais ou a cada três meses podem não aparecer.`;

export default async function AssinaturasPage() {
  const [subs, cards, categories] = await Promise.all([getSubscriptions(), getCards({ includeArchived: true }), getCategories()]);
  const cardsById = new Map(cards.map((c) => [c.id, c]));
  const categoriesById = new Map(categories.map((c) => [c.id, c]));

  const header = <PageHeader title="Assinaturas" description="Gastos que se repetem todo mês, como streaming, academia e aplicativos." />;

  if (subs.length === 0) {
    return (
      <>
        {header}
        <EmptyState icon={Repeat} title="Nenhuma assinatura encontrada" description={NOTE} />
      </>
    );
  }

  const active = subs.filter((s) => s.active);
  const stopped = subs.filter((s) => !s.active);
  const monthly = monthlySubscriptionCents(subs);
  const rise = active.filter((s) => s.changeCents > 0);

  return (
    <>
      {header}

      <div className="grid gap-4 md:gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="grid content-start gap-4 md:gap-6">
          <section className="rounded-3xl bg-hero p-5 text-hero-foreground md:p-6">
            <p className="text-sm font-medium text-hero-muted">Por mês</p>
            <p className="valor mt-1 text-[40px] leading-none font-bold tracking-tighter">{formatBRL(monthly)}</p>
            <p className="mt-3 text-[15px] text-hero-muted">
              {active.length} {active.length === 1 ? "assinatura ativa" : "assinaturas ativas"}
            </p>
            <div className="mt-5 rounded-2xl bg-white/10 p-4">
              <p className="text-[13px] text-hero-muted">Em 12 meses, isso dá</p>
              <p className="valor mt-0.5 text-2xl font-bold">{formatBRL(monthly * 12)}</p>
            </div>
          </section>

          {rise.length > 0 && (
            <div className="flex items-start gap-3 rounded-2xl border border-warning-border bg-warning-surface p-4 text-warning-foreground">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
                <TrendingUp className="size-5" aria-hidden />
              </span>
              <p className="text-[15px]">
                <span className="block font-semibold">
                  {rise.length === 1 ? "1 assinatura ficou mais cara" : `${rise.length} assinaturas ficaram mais caras`}
                </span>
                <span className="text-[13px] opacity-90">{rise.map((s) => `${s.title} (+${formatBRL(s.changeCents)})`).join(" · ")}</span>
              </p>
            </div>
          )}

          <p className="flex items-start gap-2.5 px-1 text-[13px] text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            {NOTE}
          </p>
        </div>

        <div className="grid content-start gap-4 md:gap-6">
          {active.length > 0 && (
            <Section title="Ativas">
              <SubscriptionList subs={active} cardsById={cardsById} categoriesById={categoriesById} />
            </Section>
          )}
          {stopped.length > 0 && (
            <Section title="Sem cobrança recente">
              <p className="-mt-2 mb-3 text-[13px] text-muted-foreground">Não apareceram neste mês nem no anterior. Talvez você tenha cancelado.</p>
              <SubscriptionList subs={stopped} cardsById={cardsById} categoriesById={categoriesById} muted />
            </Section>
          )}
        </div>
      </div>
    </>
  );
}

function SubscriptionList({
  subs,
  cardsById,
  categoriesById,
  muted,
}: {
  subs: Subscription[];
  cardsById: Map<string, Card>;
  categoriesById: Map<string, Category>;
  muted?: boolean;
}) {
  return (
    <ul className="grid gap-1">
      {subs.map((s) => {
        const c = s.categoryId ? categoriesById.get(s.categoryId) : undefined;
        const source = s.cardId ? (cardsById.get(s.cardId)?.name ?? "Cartão") : paymentMethodInfo(s.paymentMethod).label;
        return (
          <li key={s.key}>
            <Link
              href={buildHref("/lancamentos", {}, { q: s.title })}
              className={`-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-muted ${muted ? "opacity-70" : ""}`}
            >
              <CategoryIcon color={c?.color} icon={c?.icon} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{s.title}</span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  {source} · desde {formatMonthShortBR(s.since)}
                  <span className="max-sm:hidden"> · última em {formatDateBR(s.lastDate)}</span>
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="valor block text-[15px] font-semibold">
                  {formatBRL(s.amountCents)}
                  <span className="text-xs font-normal text-muted-foreground">/mês</span>
                </span>
                {s.changeCents > 0 ? (
                  <span className="valor block text-xs font-medium text-warning-foreground dark:text-warning">subiu {formatBRL(s.changeCents)}</span>
                ) : (
                  <span className="valor block text-xs text-muted-foreground">{formatBRL(s.amountCents * 12)}/ano</span>
                )}
              </span>
              <ChevronRight className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
