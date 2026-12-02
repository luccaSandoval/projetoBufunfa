"use client";

import { startTransition, useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, CircleCheck, Copy, Info, Layers, ShieldAlert, ShieldQuestion } from "lucide-react";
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
import { SubmitButton } from "@/components/bufunfa/submit-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
      className="grid max-w-xl gap-5"
      noValidate
    >
      {state?.error && <FormAlert>{state.error}</FormAlert>}

      {isGroupItem && tx && (
        <fieldset className="grid gap-2 rounded-xl border bg-muted/40 p-4">
          <legend className="sr-only">Quais parcelas alterar</legend>
          <p className="flex items-center gap-2 text-sm font-medium">
            <Layers className="size-4 text-primary" aria-hidden />
            Parcela {tx.installment_number}/{tx.installment_total} de uma compra parcelada
          </p>
          <div className="grid gap-1.5 sm:grid-cols-3">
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
                  "flex cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm",
                  scope === value && "border-primary ring-1 ring-primary",
                )}
              >
                <input type="radio" name="scope" value={value} checked={scope === value} onChange={() => setScope(value)} className="accent-[var(--primary)]" />
                {label}
              </label>
            ))}
          </div>
          {lockPerInstallmentFields && (
            <p className="flex gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Ao alterar várias parcelas, data, forma de pagamento e fatura de cada uma são mantidas. O valor vale para cada parcela.
            </p>
          )}
        </fieldset>
      )}

      {/* Gasto ou estorno */}
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de lançamento">
        <input type="hidden" name="is_refund" value={isRefund ? "true" : "false"} />
        {[
          { value: false, label: "Gasto", icon: ArrowUpRight },
          { value: true, label: "Estorno / crédito", icon: ArrowDownLeft },
        ].map(({ value, label, icon: Icon }) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={isRefund === value}
            onClick={() => setIsRefund(value)}
            className={cn(
              "flex h-10 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors",
              isRefund === value ? (value ? "border-primary bg-primary/10 text-primary" : "border-foreground bg-foreground text-background") : "hover:bg-muted",
            )}
          >
            <Icon className="size-4" aria-hidden /> {label}
          </button>
        ))}
      </div>

      <FormField
        name="amount"
        label={isInstallment && amountMode === "parcela" ? "Valor de cada parcela (R$)" : "Valor (R$)"}
        inputMode="decimal"
        placeholder="0,00"
        value={amountText}
        onChange={(e) => setAmountText(e.target.value)}
        errors={fe?.amount_cents ?? fe?.amount}
        className="h-12 text-lg font-semibold"
        required
      />

      <FormField
        name="description_original"
        label="Descrição"
        placeholder="Ex.: Mercado do mês, iFood, Uber..."
        defaultValue={v?.description_original ?? tx?.description_original}
        errors={fe?.description_original}
        required
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          name="purchase_date"
          label="Data da compra"
          type="date"
          value={purchaseDate}
          onChange={(e) => setPurchaseDate(e.target.value)}
          errors={fe?.purchase_date}
          disabled={lockPerInstallmentFields}
          required
        />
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
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          name="payment_method"
          label="Forma de pagamento"
          value={method}
          onValueChange={(next) => {
            setMethod(next as PaymentMethod);
            markEdited("payment_method");
          }}
          errors={fe?.payment_method}
          disabled={lockPerInstallmentFields}
          options={PAYMENT_METHODS.map((p) => ({ value: p.value, label: p.label, icon: p.icon }))}
        />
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
            options={cards.map((c) => ({ value: c.id, label: c.last4 ? `${c.name} •${c.last4}` : c.name, color: c.color, categoryIcon: "credit-card" }))}
          />
        )}
      </div>

      {noCards && (
        <FormAlert variant="info">
          Você ainda não tem cartões.{" "}
          <Link href="/cartoes/novo" className="font-medium text-primary underline">
            Cadastre um cartão
          </Link>{" "}
          ou escolha outra forma de pagamento.
        </FormAlert>
      )}

      {/* Parcelamento (só ao criar) */}
      {!isEdit && (
        <div className="grid gap-4 rounded-xl border p-4">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-medium">Compra parcelada</span>
              <span className="block text-xs text-muted-foreground">Gera todas as parcelas, cada uma na fatura certa.</span>
            </span>
            <input
              type="checkbox"
              name="is_installment"
              checked={isInstallment}
              onChange={(e) => setIsInstallment(e.target.checked)}
              className="size-5 accent-[var(--primary)]"
            />
          </label>

          {isInstallment && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  name="installments"
                  label="Nº de parcelas"
                  type="number"
                  min={2}
                  max={MAX_INSTALLMENTS}
                  inputMode="numeric"
                  value={installments}
                  onChange={(e) => setInstallments(Math.max(0, Number(e.target.value)))}
                  errors={fe?.installments}
                />
                <SelectField
                  name="amount_mode"
                  label="O valor informado é"
                  value={amountMode}
                  onValueChange={(next) => setAmountMode(next as "total" | "parcela")}
                  options={[
                    { value: "total", label: "Total da compra" },
                    { value: "parcela", label: "Valor da parcela" },
                  ]}
                />
              </div>
              {preview && (
                <p className="rounded-lg bg-primary/10 px-3 py-2 text-sm text-primary">
                  {installments}x de <strong>{formatBRL(preview.parcel)}</strong>
                  {preview.first !== preview.parcel && <> (1ª de {formatBRL(preview.first)})</>} = {formatBRL(preview.total)}
                  {monthISO && preview.last && (
                    <>
                      {" "}
                      · de {formatMonthShortBR(monthISO)} a {formatMonthShortBR(preview.last)}
                    </>
                  )}
                </p>
              )}
            </>
          )}
        </div>
      )}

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
            className="h-10 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 md:text-sm dark:bg-input/30"
          />
          {manualMonth && autoMonth && manualMonth !== isoToMonthInput(autoMonth) && !lockPerInstallmentFields && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setManualMonth(null)}>
              Usar automático
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {monthISO ? <>Entra em <strong>{formatMonthBR(monthISO)}</strong>. </> : null}
          {method === "credito" && card
            ? `Calculado pelo fechamento do cartão (dia ${card.closing_day}). Pode ajustar se precisar.`
            : "Calculado pela data da compra. Pode ajustar se precisar."}
        </p>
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
          <p className="text-xs text-muted-foreground">
            Compras que você não reconhece aparecem em destaque no Resumo até você resolver.
            {isGroupItem && " Vale para as parcelas escolhidas acima."}
          </p>
        </div>
      )}

      <details className="group rounded-xl border p-4 [&_summary]:cursor-pointer" open={Boolean(tx?.display_name || tx?.notes || tx?.is_fee)}>
        <summary className="text-sm font-medium">Mais opções</summary>
        <div className="mt-4 grid gap-5">
          <FormField
            name="display_name"
            label="Nome do estabelecimento (opcional)"
            placeholder="Ex.: Padaria do Zé"
            hint="Como você quer ver esse gasto na lista."
            defaultValue={v?.display_name ?? tx?.display_name ?? ""}
            errors={fe?.display_name}
          />
          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" name="is_fee" defaultChecked={v ? v.is_fee === "on" : tx?.is_fee} className="size-4 accent-[var(--primary)]" />
            É uma taxa (anuidade, IOF, juros, seguro, encargos)
          </label>
          <div className="grid gap-1.5">
            <Label htmlFor="notes">Notas</Label>
            <textarea
              id="notes"
              name="notes"
              rows={3}
              defaultValue={v?.notes ?? tx?.notes ?? ""}
              placeholder="Algo para lembrar sobre este gasto"
              className="rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
            />
          </div>
        </div>
      </details>

      {state?.duplicates && state.duplicates.length > 0 && (
        <div role="alert" className="grid gap-3 rounded-2xl border border-amber-500/50 bg-amber-500/10 p-4">
          <p className="flex items-start gap-2 text-sm font-medium text-amber-900 dark:text-amber-200">
            <Copy className="mt-0.5 size-4 shrink-0" aria-hidden />
            {state.duplicates.length === 1
              ? "Já existe um lançamento parecido (mesma data e mesmo valor). Quer salvar mesmo assim?"
              : `Já existem ${state.duplicates.length} lançamentos parecidos (mesma data e mesmo valor). Quer salvar mesmo assim?`}
          </p>
          <ul className="divide-y overflow-hidden rounded-xl border bg-background text-sm">
            {state.duplicates.map((d) => (
              <li key={d.id}>
                <Link href={`/lancamentos/${d.id}`} target="_blank" className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-muted">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{d.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDateBR(d.purchase_date)} · {d.source}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatBRL(d.amount_cents)}</span>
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

      <div className="flex flex-wrap gap-2">
        <SubmitButton pending={pending}>{isEdit ? "Salvar alterações" : "Salvar lançamento"}</SubmitButton>
        {!isEdit && (
          <Button type="submit" name="intent" value="save_new" variant="outline" size="lg" className="h-10" disabled={pending}>
            Salvar e lançar outro
          </Button>
        )}
        <Link href="/lancamentos" className={buttonVariants({ variant: "ghost", size: "lg", className: "h-10" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
