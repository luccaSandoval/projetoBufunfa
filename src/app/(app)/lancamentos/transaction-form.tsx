"use client";

import { startTransition, useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { CircleCheck, Copy, Info, Layers, Minus, Percent, Plus, ShieldAlert, ShieldQuestion, Undo2 } from "lucide-react";
import { createTransaction, updateTransaction } from "@/lib/actions/transactions";
import type { ActionState } from "@/lib/actions/result";
import { addMonths, creditReferenceMonth, formatDateBR, formatMonthBR, formatMonthShortBR, isISODate, isoToMonthInput, monthOf, todayISO } from "@/lib/dates";
import { MAX_INSTALLMENTS, splitAmount } from "@/lib/installments";
import { formatBRL, parseBRLToCents } from "@/lib/money";
import { PAYMENT_METHODS } from "@/lib/payment-methods";
import type { Card, Category, InstallmentScope, PaymentMethod, Transaction } from "@/lib/types";
import { FormField } from "@/components/bufunfa/form-field";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { SelectField } from "@/components/bufunfa/select-field";
import { CategoryPicker } from "@/components/bufunfa/category-picker";
import { Picker } from "@/components/bufunfa/picker";
import { StickyFooter } from "@/components/bufunfa/page-header";
import { SubmitButton } from "@/components/bufunfa/submit-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

type Props = {
  cards: Card[];
  categories: Category[];
  /** Presente = modo edição. */
  transaction?: Transaction;
};

function centsToInput(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function TransactionForm({ cards, categories, transaction: tx }: Props) {
  const isEdit = Boolean(tx);
  const isGroupItem = Boolean(tx?.installment_group_id);
  const boundAction = tx ? updateTransaction.bind(null, tx.id) : createTransaction;
  const [state, action, pending] = useActionState<ActionState, FormData>(boundAction, undefined);
  const v = state?.values;
  // Campos mexidos depois do último envio: o erro antigo some assim que a pessoa corrige
  const [edited, setEdited] = useState<ReadonlySet<string>>(() => new Set());
  const fe = useMemo(() => {
    const all = state?.fieldErrors;
    if (!all) return undefined;
    return Object.fromEntries(Object.entries(all).filter(([k]) => !edited.has(k === "amount_cents" ? "amount" : k)));
  }, [state, edited]);
  const markEdited = (name: string) => {
    if (name && !edited.has(name)) setEdited((prev) => new Set(prev).add(name));
  };

  const [isRefund, setIsRefund] = useState(tx?.is_refund ?? false);
  const [isFee, setIsFee] = useState(() => (v ? v.is_fee === "on" : (tx?.is_fee ?? false)));
  const [amountText, setAmountText] = useState(tx ? centsToInput(tx.amount_cents) : "");
  const [purchaseDate, setPurchaseDate] = useState(tx?.purchase_date ?? todayISO());
  const [method, setMethod] = useState<PaymentMethod>(tx?.payment_method ?? (cards.length ? "credito" : "pix"));
  const [cardId, setCardId] = useState(tx?.card_id ?? cards[0]?.id ?? "");
  const [isInstallment, setIsInstallment] = useState(false);
  const [installments, setInstallments] = useState(2);
  const [amountMode, setAmountMode] = useState<"total" | "parcela">("total");
  const [manualMonth, setManualMonth] = useState<string | null>(tx ? isoToMonthInput(tx.reference_month) : null);
  const [scope, setScope] = useState<InstallmentScope>("one");

  const lockPerInstallmentFields = isGroupItem && scope !== "one";
  const card = cards.find((c) => c.id === cardId) ?? null;

  const autoMonth = useMemo(() => {
    if (!isISODate(purchaseDate)) return null;
    if (method === "credito" && card) return creditReferenceMonth(purchaseDate, card.closing_day, card.due_day);
    return monthOf(purchaseDate);
  }, [purchaseDate, method, card]);

  const monthISO = manualMonth ? `${manualMonth}-01` : autoMonth;
  const cents = parseBRLToCents(amountText);

  const preview = useMemo(() => {
    if (!isInstallment || !cents || cents <= 0 || installments < 2) return null;
    const parts = amountMode === "total" ? splitAmount(cents, installments) : Array(installments).fill(cents);
    const total = parts.reduce((a, b) => a + b, 0);
    const last = monthISO ? addMonths(monthISO, installments - 1) : null;
    return { parcel: parts[parts.length - 1], first: parts[0], total, last };
  }, [isInstallment, cents, installments, amountMode, monthISO]);

  const noCards = method === "credito" && cards.length === 0;

  return (
    <form
      // Envio manual: com <form action>, o React limpa o formulário quando a ação volta
      // (erro ou aviso de duplicado) e os selects voltavam ao valor inicial.
      onSubmit={(e) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
        const formData = new FormData(e.currentTarget, submitter);
        setEdited(new Set());
        startTransition(() => action(formData));
      }}
      onInput={(e) => markEdited((e.target as HTMLInputElement).name)}
      className="mx-auto grid w-full max-w-2xl gap-4"
      noValidate
    >
      {state?.error && <FormAlert>{state.error}</FormAlert>}

      {isGroupItem && tx && (
        <fieldset className="grid gap-3 rounded-2xl border bg-card p-4">
          <legend className="sr-only">Quais parcelas alterar</legend>
          <p className="flex items-center gap-2 text-[15px] font-semibold">
            <Layers className="size-5 text-primary" aria-hidden />
            Parcela {tx.installment_number}/{tx.installment_total} de uma compra parcelada
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {(
              [
                ["one", "Só esta parcela"],
                ["following", "Esta e as próximas"],
                ["all", "Todas as parcelas"],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center gap-2.5 rounded-lg border bg-card px-3 text-sm font-medium",
                  scope === value && "border-primary bg-accent text-accent-foreground",
                )}
              >
                <input type="radio" name="scope" value={value} checked={scope === value} onChange={() => setScope(value)} className="size-4 accent-[var(--primary)]" />
                {label}
              </label>
            ))}
          </div>
          {lockPerInstallmentFields && (
            <p className="flex gap-1.5 text-[13px] text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              Ao alterar várias parcelas, data, forma de pagamento e fatura de cada uma são mantidas. O valor vale para cada parcela.
            </p>
          )}
        </fieldset>
      )}

      {/* Valor em destaque */}
      <div className="rounded-2xl border bg-card px-4 py-5 text-center">
        <label htmlFor="amount" className="text-sm font-medium text-muted-foreground">
          {isInstallment && amountMode === "parcela" ? "Valor de cada parcela" : isRefund ? "Valor do estorno" : "Valor"}
        </label>
        <div className="mt-1 flex items-baseline justify-center gap-2">
          <span className="text-2xl font-semibold text-muted-foreground">R$</span>
          <input
            id="amount"
            name="amount"
            inputMode="decimal"
            placeholder="0,00"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            aria-invalid={Boolean(fe?.amount_cents ?? fe?.amount) || undefined}
            aria-describedby={fe?.amount_cents ?? fe?.amount ? "amount-error" : undefined}
            required
            autoComplete="off"
            className={cn(
              "valor w-full max-w-64 min-w-0 bg-transparent text-center text-[40px] leading-tight font-bold tracking-tight outline-none placeholder:text-muted-foreground/50",
              isRefund && "text-success",
            )}
          />
        </div>
        {(fe?.amount_cents ?? fe?.amount) && (
          <p id="amount-error" className="mt-1 text-[13px] text-destructive">
            {(fe?.amount_cents ?? fe?.amount)![0]}
          </p>
        )}
      </div>

      <FormField
        name="description_original"
        label="Descrição"
        placeholder="Ex.: Mercado do mês, iFood, Uber..."
        defaultValue={v?.description_original ?? tx?.description_original}
        errors={fe?.description_original}
        required
      />

      <div className="grid grid-cols-2 gap-3">
        <FormField
          name="display_name"
          label="Estabelecimento"
          placeholder="Ex.: Padaria do Zé"
          defaultValue={v?.display_name ?? tx?.display_name ?? ""}
          errors={fe?.display_name}
        />
        <FormField
          name="purchase_date"
          label="Data"
          type="date"
          value={purchaseDate}
          onChange={(e) => setPurchaseDate(e.target.value)}
          errors={fe?.purchase_date}
          disabled={lockPerInstallmentFields}
          required
        />
      </div>

      {/* Forma de pagamento */}
      <fieldset className="grid gap-1.5" disabled={lockPerInstallmentFields}>
        <legend className="mb-1.5 text-sm font-medium">Forma de pagamento</legend>
        <input type="hidden" name="payment_method" value={method} />
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Forma de pagamento">
          {PAYMENT_METHODS.map((p) => {
            const on = method === p.value;
            return (
              <button
                key={p.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setMethod(p.value);
                  markEdited("payment_method");
                }}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border bg-card px-1 py-2 text-[13px] font-medium transition-colors disabled:opacity-50",
                  on ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted",
                )}
              >
                <p.icon className="size-5" aria-hidden />
                {p.value === "credito" ? "Crédito" : p.label}
              </button>
            );
          })}
        </div>
        {fe?.payment_method && <p className="text-xs text-destructive">{fe.payment_method[0]}</p>}
      </fieldset>

      {method === "credito" && !noCards && (
        <SelectField
          name="card_id"
          label="Cartão"
          value={cardId}
          onValueChange={(next) => {
            setCardId(next);
            markEdited("card_id");
          }}
          errors={fe?.card_id}
          disabled={lockPerInstallmentFields}
          options={cards.map((c) => ({
            value: c.id,
            label: `${c.last4 ? `${c.name} •${c.last4}` : c.name} · fecha dia ${c.closing_day}`,
            color: c.color,
            categoryIcon: "credit-card",
          }))}
        />
      )}

      {noCards && (
        <FormAlert variant="info">
          Você ainda não tem cartões.{" "}
          <Link href="/cartoes/novo" className="font-semibold text-primary underline">
            Cadastre um cartão
          </Link>{" "}
          ou escolha outra forma de pagamento.
        </FormAlert>
      )}

      {/* Parcelamento (só ao criar) */}
      {!isEdit && (
        <div className="grid gap-4 rounded-2xl border bg-card p-4">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span>
              <span className="block text-[15px] font-semibold">Parcelado</span>
              <span className="block text-[13px] text-muted-foreground">Gera todas as parcelas, cada uma na fatura certa.</span>
            </span>
            <Switch checked={isInstallment} onCheckedChange={setIsInstallment} />
          </label>
          {isInstallment && <input type="hidden" name="is_installment" value="on" />}

          {isInstallment && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 rounded-xl border bg-background p-1">
                  <button
                    type="button"
                    onClick={() => setInstallments((n) => Math.max(2, n - 1))}
                    className="flex size-11 items-center justify-center rounded-lg hover:bg-muted disabled:opacity-40"
                    disabled={installments <= 2}
                    aria-label="Menos parcelas"
                  >
                    <Minus className="size-5" aria-hidden />
                  </button>
                  <input
                    name="installments"
                    type="number"
                    min={2}
                    max={MAX_INSTALLMENTS}
                    inputMode="numeric"
                    value={installments}
                    onChange={(e) => setInstallments(Math.max(0, Number(e.target.value)))}
                    aria-label="Número de parcelas"
                    aria-invalid={Boolean(fe?.installments) || undefined}
                    className="valor w-12 bg-transparent text-center text-lg font-bold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <span className="-ml-2 pr-1 text-lg font-bold">x</span>
                  <button
                    type="button"
                    onClick={() => setInstallments((n) => Math.min(MAX_INSTALLMENTS, n + 1))}
                    className="flex size-11 items-center justify-center rounded-lg hover:bg-muted disabled:opacity-40"
                    disabled={installments >= MAX_INSTALLMENTS}
                    aria-label="Mais parcelas"
                  >
                    <Plus className="size-5" aria-hidden />
                  </button>
                </div>
                {preview && (
                  <p className="valor text-[15px]">
                    de <strong className="text-lg">{formatBRL(preview.parcel)}</strong>
                  </p>
                )}
              </div>
              {fe?.installments && <p className="text-xs text-destructive">{fe.installments[0]}</p>}
              <SelectField
                name="amount_mode"
                label="O valor informado é"
                size="sm"
                value={amountMode}
                onValueChange={(next) => setAmountMode(next as "total" | "parcela")}
                options={[
                  { value: "total", label: "Total da compra" },
                  { value: "parcela", label: "Valor da parcela" },
                ]}
              />
              {preview && (
                <p className="rounded-xl bg-accent px-3.5 py-3 text-[13px] text-accent-foreground">
                  {installments}x de <strong className="valor">{formatBRL(preview.parcel)}</strong>
                  {preview.first !== preview.parcel && <> (1ª de {formatBRL(preview.first)})</>} = <span className="valor">{formatBRL(preview.total)}</span>.
                  {monthISO && preview.last && (
                    <>
                      {" "}
                      A 1ª parcela cai na fatura de <strong>{formatMonthBR(monthISO)}</strong> e a última em {formatMonthShortBR(preview.last)}.
                    </>
                  )}
                </p>
              )}
            </>
          )}
        </div>
      )}

      <div className="grid gap-1.5">
        <Label htmlFor="category_id">Categoria</Label>
        <CategoryPicker
          id="category_id"
          name="category_id"
          categories={categories}
          defaultValue={v?.category_id ?? tx?.category_id ?? ""}
          invalid={Boolean(fe?.category_id)}
        />
        {fe?.category_id && <p className="text-xs text-destructive">{fe.category_id[0]}</p>}
      </div>

      {/* Mês de referência */}
      <div className="grid gap-1.5">
        <Label htmlFor="reference_month">{method === "credito" ? "Fatura" : "Mês de referência"}</Label>
        <div className="flex items-center gap-2">
          <input
            id="reference_month"
            name="reference_month"
            type="month"
            value={manualMonth ?? (autoMonth ? isoToMonthInput(autoMonth) : "")}
            onChange={(e) => setManualMonth(e.target.value || null)}
            disabled={lockPerInstallmentFields}
            className="h-13 min-w-0 flex-1 rounded-lg border border-input bg-card px-3.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/20"
          />
          {manualMonth && autoMonth && manualMonth !== isoToMonthInput(autoMonth) && !lockPerInstallmentFields && (
            <Button type="button" variant="ghost" onClick={() => setManualMonth(null)}>
              Usar automático
            </Button>
          )}
        </div>
        <p className="text-[13px] text-muted-foreground">
          {monthISO ? <>Entra em <strong>{formatMonthBR(monthISO)}</strong>. </> : null}
          {method === "credito" && card
            ? `Calculado pelo fechamento do cartão (dia ${card.closing_day}). Pode ajustar se precisar.`
            : "Calculado pela data da compra. Pode ajustar se precisar."}
        </p>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="notes">
          Notas <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          defaultValue={v?.notes ?? tx?.notes ?? ""}
          placeholder="Algo para lembrar sobre este gasto"
          className="rounded-lg border border-input bg-card px-3.5 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/20"
        />
      </div>

      {/* Estorno e taxa */}
      <div className="divide-y rounded-2xl border bg-card">
        <input type="hidden" name="is_refund" value={isRefund ? "true" : "false"} />
        {isFee && <input type="hidden" name="is_fee" value="on" />}
        <label className="flex min-h-16 cursor-pointer items-center gap-3 px-4 py-3">
          <Undo2 className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">É um estorno</span>
            <span className="block text-[13px] text-muted-foreground">Dinheiro que voltou (crédito na fatura)</span>
          </span>
          <Switch checked={isRefund} onCheckedChange={setIsRefund} />
        </label>
        <label className="flex min-h-16 cursor-pointer items-center gap-3 px-4 py-3">
          <Percent className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">É uma taxa</span>
            <span className="block text-[13px] text-muted-foreground">Anuidade, IOF, juros, seguro, encargos</span>
          </span>
          <Switch checked={isFee} onCheckedChange={setIsFee} />
        </label>
      </div>

      {tx && (
        <div className="grid gap-1.5">
          <Label htmlFor="review_status">Situação</Label>
          <Picker
            id="review_status"
            name="review_status"
            defaultValue={v?.review_status ?? tx.review_status}
            options={[
              { value: "ok", label: "Tudo certo", icon: CircleCheck },
              { value: "nao_reconhecido", label: "Não reconheço essa compra", icon: ShieldQuestion },
              { value: "contestado", label: "Contestada com o banco", icon: ShieldAlert },
            ]}
          />
          <p className="text-[13px] text-muted-foreground">
            Compras que você não reconhece aparecem em destaque no Resumo até você resolver.
            {isGroupItem && " Vale para as parcelas escolhidas acima."}
          </p>
        </div>
      )}

      {state?.duplicates && state.duplicates.length > 0 && (
        <div role="alert" className="grid gap-3 rounded-2xl border border-warning-border bg-warning-surface p-4">
          <p className="flex items-start gap-2 text-sm font-semibold text-warning-foreground">
            <Copy className="mt-0.5 size-4 shrink-0" aria-hidden />
            {state.duplicates.length === 1
              ? "Já existe um lançamento parecido (mesma data e mesmo valor). Quer salvar mesmo assim?"
              : `Já existem ${state.duplicates.length} lançamentos parecidos (mesma data e mesmo valor). Quer salvar mesmo assim?`}
          </p>
          <ul className="divide-y overflow-hidden rounded-xl border bg-card text-sm">
            {state.duplicates.map((d) => (
              <li key={d.id}>
                <Link href={`/lancamentos/${d.id}`} target="_blank" className="flex min-h-12 items-center justify-between gap-3 px-3 py-2 hover:bg-muted">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{d.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDateBR(d.purchase_date)} · {d.source}
                    </span>
                  </span>
                  <span className="valor shrink-0 font-semibold">{formatBRL(d.amount_cents)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            {/* mantém a escolha "salvar e lançar outro" do envio anterior */}
            {v?.intent && <input type="hidden" name="intent" value={v.intent} />}
            <Button type="submit" name="confirm_duplicate" value="1" disabled={pending}>
              Salvar mesmo assim
            </Button>
            <Link href="/lancamentos" className={buttonVariants({ variant: "outline" })}>
              Não salvar
            </Link>
          </div>
        </div>
      )}

      {!isEdit && (
        <Button type="submit" name="intent" value="save_new" variant="outline" size="lg" className="md:hidden" disabled={pending}>
          Salvar e lançar outro
        </Button>
      )}

      <StickyFooter>
        <SubmitButton pending={pending}>{isEdit ? "Salvar alterações" : "Salvar lançamento"}</SubmitButton>
        {!isEdit && (
          <Button type="submit" name="intent" value="save_new" variant="outline" size="lg" className="hidden h-14 md:inline-flex" disabled={pending}>
            Salvar e lançar outro
          </Button>
        )}
      </StickyFooter>
    </form>
  );
}
