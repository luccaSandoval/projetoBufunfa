import type { Metadata } from "next";
import Link from "next/link";
import { BadgePercent, FileUp, Gauge, ListOrdered, PartyPopper, PiggyBank, SearchX, ShieldAlert, TrendingDown, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { MonthNav } from "@/components/bufunfa/month-nav";
import { TransactionFilters } from "@/components/bufunfa/transaction-filters";
import { sumTransactions } from "@/components/bufunfa/transaction-list";
import { CategoryBreakdown, byCategory } from "@/components/bufunfa/category-breakdown";
import { MonthlyChart } from "@/components/bufunfa/monthly-chart";
import { BudgetProgress, budgetRows } from "@/components/bufunfa/budget-progress";
import { buttonVariants } from "@/components/ui/button";
import { getCards, getCategories, getDisplayName, getFlaggedTransactions, getTransactions } from "@/lib/data/queries";
import { addMonths, formatDateBR, greetingBR, formatMonthBR, formatMonthShortBR, monthInputToISO, monthOf, todayISO } from "@/lib/dates";
import { buildHref, hasActiveFilters, toQueryFilters, type FilterParams } from "@/lib/filters";
import { formatBRL } from "@/lib/money";
import { paymentMethodInfo } from "@/lib/payment-methods";
import { transactionTitle, type Card, type Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Resumo" };

const HISTORY_MONTHS = 6;

function sourceKey(t: Transaction) {
  return t.payment_method === "credito" && t.card_id ? `card:${t.card_id}` : t.payment_method;
}

function sourceName(key: string, cardsById: Map<string, Card>) {
  if (key.startsWith("card:")) return cardsById.get(key.slice(5))?.name ?? "Cartão";
  return paymentMethodInfo(key as Transaction["payment_method"]).label;
}

export default async function ResumoPage({ searchParams }: { searchParams: Promise<FilterParams> }) {
  const sp = await searchParams;
  const thisMonth = monthOf(todayISO());
  const month = monthInputToISO(sp.mes ?? "") ?? thisMonth;

  // Janela fixa do gráfico: os últimos 6 meses até o mês atual. Escolher um mês dentro dela
  // não mexe nas colunas (só muda a verde); um mês fora dela leva a janela até ele.
  let lastChartMonth = month > thisMonth ? month : thisMonth;
  if (month < addMonths(lastChartMonth, -(HISTORY_MONTHS - 1))) lastChartMonth = addMonths(month, HISTORY_MONTHS - 1);
  const firstChartMonth = addMonths(lastChartMonth, -(HISTORY_MONTHS - 1));
  // busca também o mês anterior ao escolhido (comparação "x% a mais que…")
  const fromMonth = [firstChartMonth, addMonths(month, -1)].sort()[0];

  const filteredView = hasActiveFilters(sp);
  const [history, cards, categories, flagged, unfilteredMonth, displayName] = await Promise.all([
    getTransactions({ fromMonth, toMonth: lastChartMonth, ...toQueryFilters(sp), limit: 20000 }),
    getCards({ includeArchived: true }),
    getCategories(),
    getFlaggedTransactions(),
    // Orçamento é sempre do mês inteiro, mesmo com filtros na tela
    filteredView ? getTransactions({ month }) : null,
    getDisplayName(),
  ]);
  const firstName = displayName?.split(/\s+/)[0];
  const greeting = firstName ? `${greetingBR()}, ${firstName}!` : `${greetingBR()}!`;

  const current = history.filter((t) => t.reference_month === month);
  const previous = history.filter((t) => t.reference_month === addMonths(month, -1));
  const totals = sumTransactions(current);
  const prevNet = sumTransactions(previous).net;
  const filtered = filteredView;
  const budgets = budgetRows(unfilteredMonth ?? current, categories);
  const flaggedCents = flagged.reduce((s, t) => s + (t.is_refund ? 0 : t.amount_cents), 0);
  const notRecognized = flagged.filter((t) => t.review_status === "nao_reconhecido").length;
  const spWithMonth = { ...sp, mes: month.slice(0, 7) };
  const cardsById = new Map(cards.map((c) => [c.id, c]));

  const chart = Array.from({ length: HISTORY_MONTHS }, (_, i) => {
    const m = addMonths(firstChartMonth, i);
    return {
      month: m,
      label: formatMonthShortBR(m),
      cents: sumTransactions(history.filter((t) => t.reference_month === m)).net,
      current: m === month,
      // abre o Resumo daquele mês, mantendo os filtros
      href: buildHref("/resumo", sp, { mes: m.slice(0, 7) }),
    };
  });

  const fees = current.filter((t) => t.is_fee && !t.is_refund);
  const feesTotal = fees.reduce((s, t) => s + t.amount_cents, 0);

  const bySource = new Map<string, number>();
  for (const t of current) bySource.set(sourceKey(t), (bySource.get(sourceKey(t)) ?? 0) + (t.is_refund ? -t.amount_cents : t.amount_cents));
  const sources = [...bySource.entries()].filter(([, v]) => v !== 0).sort((a, b) => b[1] - a[1]);

  const biggest = current.filter((t) => !t.is_refund).sort((a, b) => b.amount_cents - a.amount_cents).slice(0, 5);
  const delta = prevNet > 0 ? ((totals.net - prevNet) / prevNet) * 100 : null;

  const header = (
    <PageHeader
      eyebrow={greeting}
      title="Sua bufunfa foi pra onde?"
      description="O raio-x do mês: tudo o que caiu nas faturas e nos outros pagamentos."
      actions={
        // lista geral, com os filtros atuais (sem prender no mês)
        <Link href={buildHref("/lancamentos", sp, { mes: undefined })} className={cn(buttonVariants({ variant: "outline" }), "rounded-full px-3")}>
          <ListOrdered aria-hidden /> Ver todos os lançamentos
        </Link>
      }
    />
  );
  const nav = <MonthNav month={month} hrefFor={(mes) => buildHref("/resumo", sp, { mes: mes === "todos" ? undefined : mes })} />;
  const filters = <TransactionFilters action="/resumo" sp={spWithMonth} cards={cards} categories={categories} />;
  const flaggedAlert =
    flagged.length > 0 ? (
      <Link
        href={buildHref("/lancamentos", {}, { situacao: notRecognized ? "verificar" : "contestado" })}
        className="mb-4 flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm transition-colors hover:bg-amber-500/15"
      >
        <ShieldAlert className="size-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
        <span className="flex-1">
          {notRecognized > 0 && (
            <>
              <strong>
                {notRecognized} {notRecognized === 1 ? "compra" : "compras"} que você não reconhece
              </strong>
              {flagged.length > notRecognized && <> e {flagged.length - notRecognized} contestada(s)</>}
            </>
          )}
          {notRecognized === 0 && (
            <strong>
              {flagged.length} {flagged.length === 1 ? "compra contestada" : "compras contestadas"}
            </strong>
          )}{" "}
          somando {formatBRL(flaggedCents)}. Toque para ver e resolver.
        </span>
      </Link>
    ) : null;

  const chartSection = (
    <section className="rounded-xl border p-4">
      <h2 className="mb-1 text-sm font-semibold">Total nos últimos {HISTORY_MONTHS} meses</h2>
      <p className="mb-3 text-xs text-muted-foreground">{filtered ? "Com os filtros aplicados." : "Por mês da fatura."} Clique numa coluna para ver o mês.</p>
      <MonthlyChart data={chart} />
      {/* O clique na coluna troca o mês do Resumo; daqui vai para os lançamentos desse mês */}
      <Link href={buildHref("/lancamentos", spWithMonth)} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-3 w-full rounded-full")}>
        <ListOrdered aria-hidden /> Ver lançamentos de {formatMonthBR(month)}
      </Link>
    </section>
  );

  if (current.length === 0) {
    return (
      <>
        {header}
        {flaggedAlert}
        {nav}
        {filters}
        {filtered ? (
          <EmptyState icon={SearchX} title="Nada encontrado" description="Nenhum lançamento deste mês bate com esses filtros." />
        ) : (
          <EmptyState
            icon={PiggyBank}
            title="Nada por aqui neste mês"
            description="Importe uma fatura ou lance seus gastos e a gente mostra direitinho pra onde foi cada centavo."
            action={
              <Link href="/importar" className={buttonVariants()}>
                <FileUp aria-hidden /> Importar fatura
              </Link>
            }
          />
        )}
        {/* Mês vazio: o gráfico continua aqui para voltar a um mês com dados */}
        {chart.some((p) => p.cents !== 0) && <div className="mt-6">{chartSection}</div>}
      </>
    );
  }

  return (
    <>
      {header}
      {flaggedAlert}
      {nav}
      {filters}

      {/* Números do mês */}
      <div className="mb-6 grid gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-primary/40 bg-primary/5 p-4 sm:col-span-2">
          <p className="text-xs text-muted-foreground">{filtered ? "Total filtrado" : "Total do mês"}</p>
          <p className="text-3xl font-semibold tracking-tight tabular-nums text-primary">{formatBRL(totals.net)}</p>
          {delta !== null && (
            <p className={cn("mt-1 inline-flex items-center gap-1 text-xs", delta > 0 ? "text-amber-700 dark:text-amber-400" : "text-primary")}>
              {delta > 0 ? <TrendingUp className="size-3.5" aria-hidden /> : <TrendingDown className="size-3.5" aria-hidden />}
              {Math.abs(delta).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}% {delta > 0 ? "a mais" : "a menos"} que {formatMonthBR(addMonths(month, -1))}
            </p>
          )}
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-xs text-muted-foreground">Gastos · estornos</p>
          <p className="text-base font-semibold tabular-nums">{formatBRL(totals.spent)}</p>
          <p className="text-xs tabular-nums text-primary">− {formatBRL(totals.refunds)}</p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-xs text-muted-foreground">Lançamentos</p>
          <p className="text-base font-semibold tabular-nums">{current.length}</p>
          <Link href={buildHref("/lancamentos", spWithMonth)} className="text-xs text-primary hover:underline">
            ver todos
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border p-4">
          <h2 className="mb-3 text-sm font-semibold">Para onde foi</h2>
          <CategoryBreakdown slices={byCategory(current, categories)} hrefFor={(id) => buildHref("/lancamentos", spWithMonth, { categoria: id })} />
        </section>

        <div className="grid content-start gap-6">
          <section className="rounded-xl border p-4">
            <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold">
              <Gauge className="size-4" aria-hidden /> Orçamentos do mês
            </h2>
            {budgets.length > 0 ? (
              <>
                {filtered && <p className="mb-2 text-xs text-muted-foreground">Considera o mês inteiro, sem os filtros.</p>}
                <div className="mt-3">
                  <BudgetProgress rows={budgets} hrefFor={(id) => buildHref("/lancamentos", { mes: month.slice(0, 7) }, { categoria: id })} />
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Defina quanto quer gastar por mês em cada categoria e acompanhe aqui.{" "}
                <Link href="/categorias" className="text-primary hover:underline">
                  Definir orçamentos
                </Link>
              </p>
            )}
          </section>

          {chartSection}

          {/* Taxas escondidas */}
          <section className={cn("rounded-xl border p-4", feesTotal > 0 && "border-amber-500/40 bg-amber-500/5")}>
            <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold">
              <BadgePercent className="size-4" aria-hidden /> Taxas escondidas
            </h2>
            {feesTotal > 0 ? (
              <>
                <p className="text-sm">
                  <strong className="tabular-nums">{formatBRL(feesTotal)}</strong> em IOF, anuidade, juros e outras taxas.
                  {" "}Em 12 meses, isso daria <strong className="tabular-nums">{formatBRL(feesTotal * 12)}</strong>.
                </p>
                <ul className="mt-2 divide-y text-sm">
                  {fees.map((t) => (
                    <li key={t.id}>
                      <Link href={`/lancamentos/${t.id}`} className="flex justify-between gap-2 py-1.5 hover:underline">
                        <span className="min-w-0 truncate">{transactionTitle(t)}</span>
                        <span className="shrink-0 tabular-nums">{formatBRL(t.amount_cents)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <PartyPopper className="size-4 text-primary" aria-hidden /> Nenhuma taxa neste mês. Sua bufunfa agradece!
              </p>
            )}
          </section>
        </div>

        <section className="rounded-xl border p-4">
          <h2 className="mb-3 text-sm font-semibold">Por cartão e forma de pagamento</h2>
          {sources.length === 0 && <p className="text-sm text-muted-foreground">Nada a somar com esses filtros.</p>}
          <ul className="divide-y text-sm">
            {sources.map(([key, cents]) => (
              <li key={key}>
                <Link
                  href={key.startsWith("card:") ? `/faturas/${key.slice(5)}?mes=${month.slice(0, 7)}` : buildHref("/lancamentos", spWithMonth, { origem: key })}
                  className="flex items-center justify-between gap-2 py-2 hover:underline"
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    {key.startsWith("card:") && (
                      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: cardsById.get(key.slice(5))?.color }} aria-hidden />
                    )}
                    <span className="truncate">{sourceName(key, cardsById)}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatBRL(cents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border p-4">
          <h2 className="mb-3 text-sm font-semibold">Maiores gastos</h2>
          <ol className="divide-y text-sm">
            {biggest.map((t) => (
              <li key={t.id}>
                <Link href={`/lancamentos/${t.id}`} className="flex items-center justify-between gap-2 py-2 hover:underline">
                  <span className="min-w-0">
                    <span className="block truncate">{transactionTitle(t)}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDateBR(t.purchase_date)}
                      {t.installment_number && ` · parcela ${t.installment_number}/${t.installment_total}`}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatBRL(t.amount_cents)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
