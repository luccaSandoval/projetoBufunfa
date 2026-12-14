import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, ChevronRight, Pencil, ReceiptText, Repeat, Percent, SearchX, TrendingDown, TrendingUp, TriangleAlert, Upload } from "lucide-react";
import { CategoryBadge, CategoryIcon } from "@/components/bufunfa/category-badge";
import { Section } from "@/components/bufunfa/section";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { MonthSwitcher } from "@/components/bufunfa/month-switcher";
import { TransactionFilters } from "@/components/bufunfa/transaction-filters";
import { sumTransactions } from "@/components/bufunfa/transaction-list";
import { CategoryBreakdown, byCategory } from "@/components/bufunfa/category-breakdown";
import { MonthlyChart } from "@/components/bufunfa/monthly-chart";
import { BudgetProgress, budgetRows } from "@/components/bufunfa/budget-progress";
import { buttonVariants } from "@/components/ui/button";
import { getCards, getCategories, getDisplayName, getFlaggedTransactions, getFutureInstallments, getMonthBills, getSubscriptions, getTransactions } from "@/lib/data/queries";
import { monthlySubscriptionCents } from "@/lib/commitments";
import { dueLabel, importHref } from "@/components/bufunfa/bills-summary";
import { addMonths, daysInMonth, daysUntil, formatDateBR, formatDayLongBR, greetingBR, formatMonthBR, formatMonthShortBR, monthInputToISO, monthOf, todayISO } from "@/lib/dates";
import { buildHref, hasActiveFilters, toQueryFilters, type FilterParams } from "@/lib/filters";
import { formatBRL } from "@/lib/money";
import { paymentMethodInfo } from "@/lib/payment-methods";
import { transactionTitle, type Card, type Transaction } from "@/lib/types";

export const metadata: Metadata = { title: "Resumo" };

const HISTORY_MONTHS = 6;

function sourceKey(t: Transaction) {
  return t.payment_method === "credito" && t.card_id ? `card:${t.card_id}` : t.payment_method;
}

function sourceName(key: string, cardsById: Map<string, Card>) {
  if (key.startsWith("card:")) return cardsById.get(key.slice(5))?.name ?? "Cartão";
  return paymentMethodInfo(key as Transaction["payment_method"]).label;
}

export default async function ResumoPage({ searchParams }: { searchParams: Promise<FilterParams & { senha?: string }> }) {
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
  const [history, cards, categories, flagged, unfilteredMonth, displayName, installments, subscriptions, bills] = await Promise.all([
    getTransactions({ fromMonth, toMonth: lastChartMonth, ...toQueryFilters(sp), limit: 20000 }),
    getCards({ includeArchived: true }),
    getCategories(),
    getFlaggedTransactions(),
    // Orçamento é sempre do mês inteiro, mesmo com filtros na tela
    filteredView ? getTransactions({ month }) : null,
    getDisplayName(),
    getFutureInstallments(),
    getSubscriptions(),
    getMonthBills(),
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

  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const feesDetail = fees
    .slice(0, 3)
    .map((t) => `${transactionTitle(t)} ${formatBRL(t.amount_cents)}`)
    .join(" · ");
  // orçamento: dias até o fim do mês (só no mês atual)
  const daysToClose =
    month === thisMonth ? daysUntil(`${month.slice(0, 8)}${String(daysInMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)))).padStart(2, "0")}`) : null;
  const allHref = buildHref("/lancamentos", spWithMonth);

  const header = (
    <>
      {/* volta do "Esqueci minha senha" */}
      {sp.senha === "1" && (
        <FormAlert variant="success" className="mb-4">
          Pronto, sua senha foi trocada.
        </FormAlert>
      )}
      <PageHeader size="hero" eyebrow={greeting} title="Sua bufunfa foi pra onde?" />
    </>
  );
  // lista do seletor de mês: de 3 meses à frente até 2 anos atrás (sempre incluindo o mês visto)
  const monthHref = (m: string) => buildHref("/resumo", sp, { mes: m.slice(0, 7) });
  const pickerMonths = Array.from({ length: 27 }, (_, i) => addMonths(thisMonth, 3 - i));
  if (!pickerMonths.includes(month)) pickerMonths.push(month);
  pickerMonths.sort().reverse();
  const nav = (
    <MonthSwitcher
      label={formatMonthBR(month).replace(" de ", " ")}
      prevHref={monthHref(addMonths(month, -1))}
      nextHref={monthHref(addMonths(month, 1))}
      options={pickerMonths.map((m) => ({ label: formatMonthBR(m).split(" ")[0], href: monthHref(m), current: m === month, year: m.slice(0, 4) }))}
    />
  );
  const filters = <TransactionFilters action="/resumo" sp={spWithMonth} cards={cards} categories={categories} leading={nav} />;
  // compromissos: parcelas que ainda vão cair e assinaturas (sempre sem filtros)
  const activeSubs = subscriptions.filter((s) => s.active);
  const nextInstallments = installments.byMonth[0];
  const commitments =
    bills.bills.length > 0 || installments.plans.length > 0 || activeSubs.length > 0 ? (
      <div className="grid gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-3">
        {bills.bills.length > 0 && (
          <CommitmentLink
            href="/faturas"
            icon={ReceiptText}
            title={`A pagar em ${formatMonthBR(bills.month).split(" ")[0]}`}
            value={formatBRL(bills.totalCents)}
            detail={
              bills.next
                ? `Próxima: ${bills.next.card.name}, ${dueLabel(bills.next)}`
                : `${bills.bills.length} ${bills.bills.length === 1 ? "fatura" : "faturas"} no mês`
            }
          />
        )}
        <CommitmentLink
          href="/parcelas"
          icon={CalendarClock}
          title="Parcelas futuras"
          value={formatBRL(installments.totalCents)}
          detail={
            nextInstallments
              ? `${formatBRL(nextInstallments.cents)} já garantidos para ${formatMonthBR(nextInstallments.month).split(" ")[0]}`
              : "Nenhuma parcela pela frente"
          }
        />
        <CommitmentLink
          href="/assinaturas"
          icon={Repeat}
          title="Assinaturas"
          value={`${formatBRL(monthlySubscriptionCents(subscriptions))}/mês`}
          detail={activeSubs.length ? `${activeSubs.length} ${activeSubs.length === 1 ? "ativa" : "ativas"} · ${formatBRL(monthlySubscriptionCents(subscriptions) * 12)} por ano` : "Nenhuma encontrada ainda"}
        />
      </div>
    ) : null;

  // fatura que já fechou e não foi importada (o lembrete dentro do app)
  const missingBill = bills.missing[0];
  const missingAlert = missingBill ? (
    <Link
      href={bills.missing.length === 1 ? importHref(missingBill) : "/faturas"}
      className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-accent p-4 text-accent-foreground transition-colors hover:brightness-[0.98]"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
        <Upload className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">
          {bills.missing.length === 1
            ? `A fatura do ${missingBill.card.name} fechou dia ${Number(missingBill.closing.slice(8, 10))}`
            : `${bills.missing.length} faturas fecharam e faltam importar`}
        </span>
        <span className="block text-[13px] opacity-90">
          {bills.missing.length === 1
            ? "Importe para o total do mês ficar certinho."
            : `${bills.missing.map((b) => b.card.name).join(", ")}. Importe para o total do mês ficar certinho.`}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0" aria-hidden />
    </Link>
  ) : null;

  const flaggedAlert =
    flagged.length > 0 ? (
      <Link
        href={buildHref("/lancamentos", {}, { situacao: notRecognized ? "verificar" : "contestado" })}
        className="flex items-center gap-3 rounded-2xl border border-warning-border bg-warning-surface p-4 text-warning-foreground transition-colors hover:brightness-[0.98]"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
          <TriangleAlert className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">
            {notRecognized > 0
              ? `${notRecognized} ${notRecognized === 1 ? "lançamento não reconhecido" : "lançamentos não reconhecidos"}`
              : `${flagged.length} ${flagged.length === 1 ? "compra contestada" : "compras contestadas"}`}
            {notRecognized > 0 && flagged.length > notRecognized && ` e ${flagged.length - notRecognized} contestado(s)`}
          </span>
          <span className="block text-[13px] opacity-90">
            Somam <span className="valor">{formatBRL(flaggedCents)}</span>. Confira antes de a fatura fechar.
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0" aria-hidden />
      </Link>
    ) : null;

  const hero = (
    <section className="rounded-3xl bg-hero p-5 text-hero-foreground md:p-6">
      <p className="text-sm font-medium text-hero-muted">{filtered ? "Total filtrado" : "Total do mês"}</p>
      <p className="valor mt-1 text-[42px] leading-none font-bold tracking-tighter md:text-5xl">{formatBRL(totals.net)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {delta !== null && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[13px] font-medium">
            {delta > 0 ? <TrendingUp className="size-4" aria-hidden /> : <TrendingDown className="size-4" aria-hidden />}
            {Math.abs(delta).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% {delta > 0 ? "a mais" : "a menos"} que {formatMonthBR(addMonths(month, -1)).split(" ")[0]}
          </span>
        )}
        {current.length > 0 && (
          <span className="valor text-[13px] text-hero-muted">
            {current.length} {current.length === 1 ? "lançamento" : "lançamentos"}
            {totals.refunds > 0 && ` · estornos − ${formatBRL(totals.refunds)}`}
          </span>
        )}
      </div>
      {chart.some((p) => p.cents !== 0) && (
        <div className="mt-5">
          <MonthlyChart data={chart} />
        </div>
      )}
      <Link href={allHref} className="mt-4 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-hero-foreground hover:underline">
        Ver lançamentos de {formatMonthBR(month).split(" ")[0]}
        <ChevronRight className="size-4" aria-hidden />
      </Link>
    </section>
  );

  if (current.length === 0) {
    return (
      <>
        {header}
        {filters}
        <div className="grid gap-4 md:gap-6">
          {missingAlert}
          {flaggedAlert}
          {filtered ? (
            <EmptyState icon={SearchX} title="Nada encontrado" description="Nenhum lançamento deste mês bate com esses filtros." />
          ) : (
            <EmptyState
              title="Nada por aqui neste mês"
              description="Importe uma fatura ou lance seus gastos e a gente mostra direitinho pra onde foi cada centavo."
              action={
                <>
                  <Link href="/importar" className={buttonVariants({ size: "lg" })}>
                    <Upload aria-hidden /> Importar fatura
                  </Link>
                  <Link href="/lancamentos/novo" className={buttonVariants({ variant: "outline", size: "lg" })}>
                    <Pencil aria-hidden /> Lançar à mão
                  </Link>
                </>
              }
            />
          )}
          {/* Mês vazio: o gráfico continua aqui para voltar a um mês com dados */}
          {chart.some((p) => p.cents !== 0) && hero}
        </div>
      </>
    );
  }

  const feesBlock = (
    <Section>
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Percent className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">Taxas do mês</p>
          <p className="truncate text-[13px] text-muted-foreground">
            {feesTotal > 0 ? feesDetail : "Nenhuma taxa neste mês. Sua bufunfa agradece!"}
          </p>
        </div>
        <span className="valor shrink-0 text-[15px] font-semibold">{formatBRL(feesTotal)}</span>
      </div>
      {feesTotal > 0 && (
        <>
          <p className="mt-3 text-[13px] text-muted-foreground">
            IOF, anuidade, juros e outras taxas. Em 12 meses, isso daria <strong className="valor text-foreground">{formatBRL(feesTotal * 12)}</strong>.
          </p>
          <ul className="mt-2 divide-y">
            {fees.map((t) => (
              <li key={t.id}>
                <Link href={`/lancamentos/${t.id}`} className="flex min-h-11 items-center justify-between gap-2 text-sm hover:underline">
                  <span className="min-w-0 truncate">{transactionTitle(t)}</span>
                  <span className="valor shrink-0 font-semibold">{formatBRL(t.amount_cents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  );

  const biggestRows = biggest.slice(0, 4);
  const detailOf = (t: Transaction) =>
    [
      formatDayLongBR(t.purchase_date),
      t.payment_method === "credito" && t.card_id ? (cardsById.get(t.card_id)?.name ?? "Cartão") : paymentMethodInfo(t.payment_method).label,
      t.installment_number ? `parcela ${t.installment_number}/${t.installment_total}` : null,
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <>
      {header}
      {filters}

      <div className="grid gap-4 md:gap-6">
        <div className="grid gap-4 md:gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          {hero}
          <div className="grid content-start gap-4 md:gap-6">
            {missingAlert}
            {flaggedAlert}
            {feesBlock}
          </div>
        </div>

        <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
          <Section title="Por categoria" link={{ href: allHref, label: "Ver todas" }}>
            <CategoryBreakdown slices={byCategory(current, categories)} limit={6} hrefFor={(id) => buildHref("/lancamentos", spWithMonth, { categoria: id })} />
          </Section>

          <Section
            title="Orçamento"
            aside={
              daysToClose !== null && daysToClose >= 0 ? (
                <span className="text-[13px] font-medium text-muted-foreground">
                  {daysToClose === 0 ? "Fecha hoje" : `${daysToClose} ${daysToClose === 1 ? "dia" : "dias"} para fechar`}
                </span>
              ) : undefined
            }
          >
            {budgets.length > 0 ? (
              <>
                {filtered && <p className="mb-2 text-[13px] text-muted-foreground">Considera o mês inteiro, sem os filtros.</p>}
                <BudgetProgress rows={budgets} hrefFor={(id) => buildHref("/lancamentos", { mes: month.slice(0, 7) }, { categoria: id })} />
              </>
            ) : (
              <p className="text-[15px] text-muted-foreground">
                Defina quanto quer gastar por mês em cada categoria e acompanhe aqui.{" "}
                <Link href="/categorias" className="font-semibold text-primary hover:underline">
                  Definir orçamentos
                </Link>
              </p>
            )}
          </Section>
        </div>

        {commitments}

        <Section title="Maiores gastos" link={{ href: buildHref("/lancamentos", spWithMonth, { ordem: "maior" }), label: "Ver lançamentos" }}>
          {/* celular: lista */}
          <ul className="grid gap-1 md:hidden">
            {biggestRows.map((t) => {
              const c = t.category_id ? categoriesById.get(t.category_id) : undefined;
              return (
                <li key={t.id}>
                  <Link href={`/lancamentos/${t.id}`} className="-mx-2 flex min-h-14 items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-muted">
                    <CategoryIcon color={c?.color} icon={c?.icon} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{transactionTitle(t)}</span>
                      <span className="block truncate text-[13px] text-muted-foreground">{detailOf(t)}</span>
                    </span>
                    <span className="valor shrink-0 text-[15px] font-semibold">{formatBRL(t.amount_cents)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {/* computador: tabela */}
          <table className="hidden w-full text-left text-sm md:table">
            <thead className="text-[13px] text-muted-foreground">
              <tr className="border-b">
                <th className="py-2 pr-3 font-medium">Descrição</th>
                <th className="py-2 pr-3 font-medium">Categoria</th>
                <th className="py-2 pr-3 font-medium">Pagamento</th>
                <th className="py-2 pr-3 font-medium">Data</th>
                <th className="py-2 text-right font-medium">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {biggestRows.map((t) => {
                const c = t.category_id ? categoriesById.get(t.category_id) : undefined;
                return (
                  <tr key={t.id} className="relative hover:bg-muted/60">
                    <td className="max-w-64 py-3 pr-3">
                      <Link href={`/lancamentos/${t.id}`} className="block truncate text-[15px] font-medium after:absolute after:inset-0">
                        {transactionTitle(t)}
                      </Link>
                      {t.installment_number && <span className="text-[13px] text-muted-foreground">parcela {t.installment_number}/{t.installment_total}</span>}
                    </td>
                    <td className="py-3 pr-3">
                      <CategoryBadge name={c?.name} color={c?.color} icon={c?.icon} />
                    </td>
                    <td className="py-3 pr-3 text-muted-foreground">
                      {t.payment_method === "credito" && t.card_id ? (cardsById.get(t.card_id)?.name ?? "Cartão") : paymentMethodInfo(t.payment_method).label}
                    </td>
                    <td className="py-3 pr-3 text-muted-foreground">{formatDateBR(t.purchase_date)}</td>
                    <td className="valor py-3 text-right text-[15px] font-semibold">{formatBRL(t.amount_cents)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Section>

        <Section title="Por cartão e forma de pagamento">
          {sources.length === 0 && <p className="text-[15px] text-muted-foreground">Nada a somar com esses filtros.</p>}
          <ul className="divide-y">
            {sources.map(([key, cents]) => (
              <li key={key}>
                <Link
                  href={key.startsWith("card:") ? `/faturas/${key.slice(5)}?mes=${month.slice(0, 7)}` : buildHref("/lancamentos", spWithMonth, { origem: key })}
                  className="flex min-h-12 items-center justify-between gap-2 text-[15px] hover:underline"
                >
                  <span className="inline-flex min-w-0 items-center gap-2.5">
                    {key.startsWith("card:") && (
                      <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: cardsById.get(key.slice(5))?.color }} aria-hidden />
                    )}
                    <span className="truncate font-medium">{sourceName(key, cardsById)}</span>
                  </span>
                  <span className="valor shrink-0 font-semibold">{formatBRL(cents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  );
}

function CommitmentLink({ href, icon: Icon, title, value, detail }: { href: string; icon: typeof Repeat; title: string; value: string; detail: string }) {
  return (
    <Link href={href} className="flex items-center gap-4 rounded-2xl border bg-card p-5 transition-colors hover:bg-muted">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium text-muted-foreground">{title}</span>
        <span className="valor block text-xl font-bold">{value}</span>
        <span className="block truncate text-[13px] text-muted-foreground">{detail}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
