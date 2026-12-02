import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, CreditCard, FileUp, Plus, ReceiptText } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { getCards, getStatementTotals, getStatements } from "@/lib/data/queries";
import { creditReferenceMonth, formatDayMonthBR, formatMonthBR, statementDates, todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Faturas" };

const SOURCE_LABEL = { pdf: "PDF", csv: "CSV", ofx: "OFX", manual: "Manual" } as const;

export default async function FaturasPage() {
  const [cards, statements, totals] = await Promise.all([getCards({ includeArchived: true }), getStatements(), getStatementTotals()]);
  const today = todayISO();

  if (cards.length === 0) {
    return (
      <>
        <PageHeader title="Faturas" description="As faturas de cada cartão, mês a mês." />
        <EmptyState
          icon={CreditCard}
          title="Nenhum cartão cadastrado"
          description="Cadastre um cartão para começar a acompanhar as faturas."
          action={
            <Link href="/cartoes/novo" className={buttonVariants()}>
              <Plus aria-hidden /> Novo cartão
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
      <PageHeader
        title="Faturas"
        description="As faturas de cada cartão, mês a mês. Tudo o que você importa ou lança no crédito cai aqui."
        actions={
          <Link href="/importar" className={buttonVariants()}>
            <FileUp aria-hidden /> Importar fatura
          </Link>
        }
      />

      <div className="grid gap-6">
        {visibleCards.map((card) => {
          const openMonth = creditReferenceMonth(today, card.closing_day, card.due_day);
          const months = new Set<string>([openMonth]);
          for (const t of totals) if (t.card_id === card.id) months.add(t.reference_month);
          // Faturas vazias só aparecem se foram importadas (as manuais vazias sobram de exclusões)
          for (const s of statements) if (s.card_id === card.id && s.source !== "manual") months.add(s.reference_month);
          const sorted = [...months].sort().reverse();

          return (
            <section key={card.id}>
              <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: card.color }} aria-hidden />
                <h2 className="text-base font-semibold">{card.name}</h2>
                <span className="text-xs text-muted-foreground">
                  fecha dia {card.closing_day} · vence dia {card.due_day}
                  {card.archived_at && " · arquivado"}
                </span>
              </div>
              <ul className="divide-y overflow-hidden rounded-xl border">
                {sorted.map((month) => {
                  const key = `${card.id}|${month}`;
                  const sum = totalsByKey.get(key);
                  const st = statementByKey.get(key);
                  const { closing, due } = statementDates(month, card.closing_day, card.due_day);
                  const isOpen = month === openMonth;
                  const isFuture = month > openMonth;
                  const informed = st?.total_cents ?? null;
                  const matches = informed !== null && sum && Math.abs(sum.net_cents - informed) <= 1;
                  return (
                    <li key={month}>
                      <Link href={`/faturas/${card.id}?mes=${month.slice(0, 7)}`} className="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-muted sm:px-4">
                        <ReceiptText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium first-letter:uppercase">
                            {formatMonthBR(month)}
                            {isOpen && <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">aberta</span>}
                            {isFuture && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-medium">futura</span>}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            fecha {formatDayMonthBR(closing)} · vence {formatDayMonthBR(due)} · {sum?.count ?? 0} lançamento(s)
                            {st && st.source !== "manual" && <> · importada ({SOURCE_LABEL[st.source]})</>}
                          </p>
                          {informed !== null && sum && (
                            <p className={cn("text-xs", matches ? "text-primary" : "text-amber-600 dark:text-amber-400")}>
                              {matches ? "Confere com o total da fatura" : `Fatura informa ${formatBRL(informed)}`}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-sm font-semibold tabular-nums">{formatBRL(sum?.net_cents ?? 0)}</span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
