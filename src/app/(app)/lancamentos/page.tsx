import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ListOrdered, Plus, SearchX, SlidersHorizontal } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { NativeSelect } from "@/components/bufunfa/native-select";
import { CategoryIcon } from "@/components/bufunfa/category-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getCards, getCategories, getTransactions } from "@/lib/data/queries";
import { addMonths, formatDateBR, formatMonthBR, monthInputToISO, todayISO, monthOf } from "@/lib/dates";
import { formatBRL, parseBRLToCents } from "@/lib/money";
import { PAYMENT_METHODS, paymentMethodInfo } from "@/lib/payment-methods";
import { signedAmount, transactionTitle, type Card, type Category, type Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Lançamentos" };

type SearchParams = {
  mes?: string;
  origem?: string;
  categoria?: string;
  q?: string;
  min?: string;
  max?: string;
  salvo?: string;
  excluido?: string;
  importado?: string;
};

function buildQuery(base: SearchParams, patch: Partial<SearchParams>) {
  const params = new URLSearchParams();
  const merged = { ...base, ...patch, salvo: undefined, excluido: undefined, importado: undefined };
  for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
  const s = params.toString();
  return s ? `/lancamentos?${s}` : "/lancamentos";
}

function sourceLabel(t: Transaction, cardsById: Map<string, Card>) {
  if (t.payment_method === "credito" && t.card_id) return cardsById.get(t.card_id)?.name ?? "Cartão";
  return paymentMethodInfo(t.payment_method).label;
}

function TransactionRow({ t, category, source }: { t: Transaction; category?: Category; source: string }) {
  const amount = signedAmount(t);
  return (
    <li>
      <Link href={`/lancamentos/${t.id}`} className="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-muted sm:px-4">
        <CategoryIcon color={category?.color} icon={category?.icon} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{transactionTitle(t)}</p>
          <p className="truncate text-xs text-muted-foreground">
            {category?.name ?? "Sem categoria"} · {source}
            {t.installment_number && (
              <>
                {" "}
                · <span className="font-medium text-foreground">{t.installment_number}/{t.installment_total}</span>
              </>
            )}
            {t.is_fee && <> · taxa</>}
          </p>
        </div>
        <span className={cn("shrink-0 text-sm font-semibold tabular-nums", amount < 0 && "text-primary")}>
          {amount < 0 ? `− ${formatBRL(-amount)}` : formatBRL(amount)}
        </span>
      </Link>
    </li>
  );
}

export default async function LancamentosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const allMonths = sp.mes === "todos";
  const month = allMonths ? undefined : (monthInputToISO(sp.mes ?? "") ?? monthOf(todayISO()));

  const [transactions, cards, categories] = await Promise.all([
    getTransactions({
      month,
      source: sp.origem,
      categoryId: sp.categoria,
      q: sp.q,
      minCents: sp.min ? (parseBRLToCents(sp.min) ?? undefined) : undefined,
      maxCents: sp.max ? (parseBRLToCents(sp.max) ?? undefined) : undefined,
    }),
    getCards({ includeArchived: true }),
    getCategories(),
  ]);

  const cardsById = new Map(cards.map((c) => [c.id, c]));
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const hasFilters = Boolean(sp.origem || sp.categoria || sp.q || sp.min || sp.max);

  const spent = transactions.filter((t) => !t.is_refund).reduce((s, t) => s + t.amount_cents, 0);
  const refunds = transactions.filter((t) => t.is_refund).reduce((s, t) => s + t.amount_cents, 0);

  // Agrupa por data da compra
  const byDate = new Map<string, Transaction[]>();
  for (const t of transactions) byDate.set(t.purchase_date, [...(byDate.get(t.purchase_date) ?? []), t]);

  const newButton = (
    <Link href="/lancamentos/novo" className={buttonVariants()}>
      <Plus aria-hidden /> Novo lançamento
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Lançamentos"
        description="A conta geral: tudo o que você gastou, em qualquer cartão, Pix, débito ou dinheiro."
        actions={newButton}
      />

      {sp.salvo && (
        <div className="mb-4">
          <FormAlert variant="success">
            {Number(sp.salvo) > 1 ? `Compra parcelada salva: ${sp.salvo} parcelas lançadas.` : "Lançamento salvo. Bufunfa sob controle!"}
          </FormAlert>
        </div>
      )}
      {sp.importado && (
        <div className="mb-4">
          <FormAlert variant="success">Fatura importada: {sp.importado} lançamento(s) salvos. Bufunfa sob controle!</FormAlert>
        </div>
      )}
      {sp.excluido && (
        <div className="mb-4">
          <FormAlert variant="info">Lançamento excluído.</FormAlert>
        </div>
      )}

      {/* Navegação por mês */}
      <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border p-1.5">
        {month ? (
          <>
            <Link href={buildQuery(sp, { mes: addMonths(month, -1).slice(0, 7) })} className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Mês anterior">
              <ChevronLeft aria-hidden />
            </Link>
            <div className="text-center">
              <p className="text-sm font-semibold first-letter:uppercase">{formatMonthBR(month)}</p>
              <Link href={buildQuery(sp, { mes: "todos" })} className="text-xs text-muted-foreground hover:underline">
                ver todos os meses
              </Link>
            </div>
            <Link href={buildQuery(sp, { mes: addMonths(month, 1).slice(0, 7) })} className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Próximo mês">
              <ChevronRight aria-hidden />
            </Link>
          </>
        ) : (
          <div className="flex w-full items-center justify-between px-2">
            <p className="text-sm font-semibold">Todos os meses</p>
            <Link href={buildQuery(sp, { mes: undefined })} className="text-xs text-primary hover:underline">
              voltar para o mês atual
            </Link>
          </div>
        )}
      </div>

      {/* Totais */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        {[
          { label: "Gastos", value: formatBRL(spent) },
          { label: "Estornos", value: refunds ? `− ${formatBRL(refunds)}` : formatBRL(0) },
          { label: "Total", value: formatBRL(spent - refunds), strong: true },
        ].map((s) => (
          <div key={s.label} className={cn("rounded-xl border p-3", s.strong && "border-primary/40 bg-primary/5")}>
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className={cn("truncate text-sm font-semibold tabular-nums sm:text-base", s.strong && "text-primary")}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filtros (GET, funciona sem JavaScript) */}
      <details className="mb-4 rounded-xl border" open={hasFilters}>
        <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-sm font-medium">
          <SlidersHorizontal className="size-4" aria-hidden /> Busca e filtros
          {hasFilters && <span className="rounded-full bg-primary px-2 text-xs text-primary-foreground">ativos</span>}
        </summary>
        <form action="/lancamentos" className="grid gap-3 border-t p-4 sm:grid-cols-2 lg:grid-cols-3">
          <input type="hidden" name="mes" value={sp.mes ?? ""} />
          <Input name="q" placeholder="Buscar descrição ou nota" defaultValue={sp.q} className="h-10" aria-label="Buscar" />
          <NativeSelect name="origem" defaultValue={sp.origem ?? ""} aria-label="Cartão ou forma de pagamento">
            <option value="">Todos os cartões e formas</option>
            <optgroup label="Cartões">
              {cards.map((c) => (
                <option key={c.id} value={`card:${c.id}`}>
                  {c.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Formas de pagamento">
              {PAYMENT_METHODS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </optgroup>
          </NativeSelect>
          <NativeSelect name="categoria" defaultValue={sp.categoria ?? ""} aria-label="Categoria">
            <option value="">Todas as categorias</option>
            <option value="none">Sem categoria</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
          <Input name="min" inputMode="decimal" placeholder="Valor mínimo" defaultValue={sp.min} className="h-10" aria-label="Valor mínimo" />
          <Input name="max" inputMode="decimal" placeholder="Valor máximo" defaultValue={sp.max} className="h-10" aria-label="Valor máximo" />
          <div className="flex gap-2">
            <Button type="submit" className="h-10 flex-1">
              Filtrar
            </Button>
            {hasFilters && (
              <Link href={buildQuery({ mes: sp.mes }, {})} className={buttonVariants({ variant: "ghost", className: "h-10" })}>
                Limpar
              </Link>
            )}
          </div>
        </form>
      </details>

      {transactions.length === 0 ? (
        hasFilters ? (
          <EmptyState icon={SearchX} title="Nada encontrado" description="Nenhum lançamento bate com esses filtros. Tente afrouxar um pouco." />
        ) : (
          <EmptyState
            icon={ListOrdered}
            title="Nenhum lançamento neste mês"
            description="Sua bufunfa está quietinha por aqui. Lance um gasto à vista ou parcelado."
            action={newButton}
          />
        )
      ) : (
        <div className="grid gap-4">
          {[...byDate.entries()].map(([date, items]) => (
            <section key={date}>
              <h2 className="mb-1.5 px-1 text-xs font-medium text-muted-foreground">{formatDateBR(date)}</h2>
              <ul className="divide-y overflow-hidden rounded-xl border">
                {items.map((t) => (
                  <TransactionRow
                    key={t.id}
                    t={t}
                    category={t.category_id ? categoriesById.get(t.category_id) : undefined}
                    source={sourceLabel(t, cardsById)}
                  />
                ))}
              </ul>
            </section>
          ))}
          <p className="text-center text-xs text-muted-foreground">
            {transactions.length} {transactions.length === 1 ? "lançamento" : "lançamentos"}
          </p>
        </div>
      )}
    </>
  );
}
