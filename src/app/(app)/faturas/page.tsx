import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, CreditCard, Plus } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BillsSummary } from "@/components/bufunfa/bills-summary";
import { getCards, getStatementTotals, getStatements } from "@/lib/data/queries";
import { monthBills } from "@/lib/bills";
import { creditReferenceMonth, formatDayLongBR, formatMonthBR, monthOf, statementDates, todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import type { Card } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Faturas" };

const SOURCE_LABEL = { pdf: "PDF", csv: "CSV", ofx: "OFX", manual: "Manual" } as const;

type Totals = Awaited<ReturnType<typeof getStatementTotals>>[number];
type Statement = Awaited<ReturnType<typeof getStatements>>[number];

export default async function FaturasPage() {
  const [cards, statements, totals] = await Promise.all([getCards({ includeArchived: true }), getStatements(), getStatementTotals()]);
  const today = todayISO();

  const cardsButton = (
    <Link href="/cartoes" className={buttonVariants({ variant: "outline" })}>
      <CreditCard aria-hidden /> Cartões
    </Link>
  );

  if (cards.length === 0) {
    return (
      <>
        <PageHeader title="Faturas" />
        <EmptyState
          icon={CreditCard}
          title="Nenhum cartão cadastrado"
          description="Cadastre um cartão para começar a acompanhar as faturas."
          action={
            <Link href="/cartoes/novo" className={buttonVariants({ size: "lg" })}>
              <Plus aria-hidden /> Adicionar cartão
            </Link>
          }
        />
      </>
    );
  }

  const totalsByKey = new Map(totals.map((t) => [`${t.card_id}|${t.reference_month}`, t]));
  const statementByKey = new Map(statements.map((s) => [`${s.card_id}|${s.reference_month}`, s]));

  // Cartões ativos sempre aparecem; arquivados só se tiverem fatura
  const visibleCards = cards.filter((c) => !c.archived_at || totals.some((t) => t.card_id === c.id));

  return (
    <>
      <PageHeader title="Faturas" actions={cardsButton} />

      <div className="mb-6">
        <BillsSummary data={monthBills({ cards, statements, totals }, monthOf(today), today)} />
      </div>

      <Tabs defaultValue={visibleCards[0]?.id}>
        {visibleCards.length > 1 && (
          <TabsList aria-label="Cartões">
            {visibleCards.map((card) => (
              <TabsTrigger key={card.id} value={card.id}>
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: card.color }} aria-hidden />
                {card.name}
              </TabsTrigger>
            ))}
          </TabsList>
        )}

        {visibleCards.map((card) => {
          const openMonth = creditReferenceMonth(today, card.closing_day, card.due_day);
          const months = new Set<string>([openMonth]);
          for (const t of totals) if (t.card_id === card.id) months.add(t.reference_month);
          // Faturas vazias só aparecem se foram importadas (as manuais vazias sobram de exclusões)
          for (const s of statements) if (s.card_id === card.id && s.source !== "manual") months.add(s.reference_month);
          const sorted = [...months].sort().reverse();
          const future = sorted.filter((m) => m > openMonth).reverse();
          const past = sorted.filter((m) => m < openMonth);
          const row = (month: string) => {
            const key = `${card.id}|${month}`;
            return <StatementRow key={month} card={card} month={month} openMonth={openMonth} sum={totalsByKey.get(key)} statement={statementByKey.get(key)} />;
          };

          return (
            <TabsContent key={card.id} value={card.id} className="grid gap-5">
              <CurrentStatement card={card} month={openMonth} sum={totalsByKey.get(`${card.id}|${openMonth}`)} statement={statementByKey.get(`${card.id}|${openMonth}`)} />

              {past.length > 0 && (
                <section>
                  <h2 className="mb-2 px-1 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">Anteriores</h2>
                  <ul className="divide-y overflow-hidden rounded-2xl border bg-card">{past.map(row)}</ul>
                </section>
              )}
              {future.length > 0 && (
                <section>
                  <h2 className="mb-2 px-1 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">Próximas, com parcelas</h2>
                  <ul className="divide-y overflow-hidden rounded-2xl border bg-card">{future.map(row)}</ul>
                </section>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </>
  );
}

/** Fatura aberta do cartão, na cor dele. */
function CurrentStatement({ card, month, sum, statement }: { card: Card; month: string; sum?: Totals; statement?: Statement }) {
  const { closing, due } = statementDates(month, card.closing_day, card.due_day);
  const closed = closing < todayISO();
  return (
    <Link
      href={`/faturas/${card.id}?mes=${month.slice(0, 7)}`}
      className="block rounded-3xl p-5 text-white transition-[filter] hover:brightness-110 md:p-6"
      style={{ background: `linear-gradient(135deg, color-mix(in oklab, ${card.color} 78%, black), color-mix(in oklab, ${card.color} 55%, black))` }}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] font-semibold first-letter:uppercase">Fatura de {formatMonthBR(month)}</p>
        <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">{closed ? "Fechada" : "Aberta"}</span>
      </div>
      <p className="valor mt-3 text-[40px] leading-none font-bold tracking-tighter">{formatBRL(sum?.net_cents ?? 0)}</p>
      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-white/75">Fecha em</dt>
          <dd className="font-semibold">{formatDayLongBR(closing)}</dd>
        </div>
        <div>
          <dt className="text-white/75">Vence em</dt>
          <dd className="font-semibold">{formatDayLongBR(due)}</dd>
        </div>
      </dl>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/20 pt-4 text-sm">
        <span className="text-white/85">
          {sum?.count ?? 0} {sum?.count === 1 ? "lançamento" : "lançamentos"}
          {statement && statement.source !== "manual" && ` · importada (${SOURCE_LABEL[statement.source]})`}
        </span>
        <span className="inline-flex items-center gap-0.5 font-semibold">
          Ver fatura <ChevronRight className="size-4" aria-hidden />
        </span>
      </div>
    </Link>
  );
}

function StatementRow({ card, month, openMonth, sum, statement }: { card: Card; month: string; openMonth: string; sum?: Totals; statement?: Statement }) {
  const { due } = statementDates(month, card.closing_day, card.due_day);
  const isFuture = month > openMonth;
  const informed = statement?.total_cents ?? null;
  const matches = informed !== null && sum && Math.abs(sum.net_cents - informed) <= 1;
  return (
    <li>
      <Link href={`/faturas/${card.id}?mes=${month.slice(0, 7)}`} className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium first-letter:uppercase">{formatMonthBR(month)}</p>
          <p className="truncate text-[13px] text-muted-foreground">
            <span className={cn("font-medium", isFuture ? "text-primary" : "text-foreground/80")}>{isFuture ? "Futura" : "Fechada"}</span>
            {" · "}vence {formatDayLongBR(due)} · {sum?.count ?? 0} {sum?.count === 1 ? "lançamento" : "lançamentos"}
            {statement && statement.source !== "manual" && ` · ${SOURCE_LABEL[statement.source]}`}
          </p>
          {informed !== null && sum && (
            <p className={cn("text-[13px] font-medium", matches ? "text-success" : "text-warning-foreground dark:text-warning")}>
              {matches ? "Confere com o total da fatura" : `Fatura informa ${formatBRL(informed)}`}
            </p>
          )}
        </div>
        <span className="valor shrink-0 text-[15px] font-semibold">{formatBRL(sum?.net_cents ?? 0)}</span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}
