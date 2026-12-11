"use client";

import { useActionState, useState } from "react";
import { saveCard } from "@/lib/actions/cards";
import type { Card } from "@/lib/types";
import { FormField } from "@/components/bufunfa/form-field";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { ColorPicker } from "@/components/bufunfa/color-picker";
import { SubmitButton } from "@/components/bufunfa/submit-button";
import { StickyFooter } from "@/components/bufunfa/page-header";

export function CardForm({ card }: { card?: Card }) {
  const [state, action, pending] = useActionState(saveCard.bind(null, card?.id ?? null), undefined);
  const fe = state?.fieldErrors;
  const v = state?.values;
  const [closing, setClosing] = useState(String(v?.closing_day ?? card?.closing_day ?? ""));
  const day = Number(closing);
  // compras a partir do dia seguinte ao fechamento vão para o mês seguinte
  const closingDay = day >= 1 && day <= 31 ? (day === 31 ? null : day + 1) : null;

  return (
    <form action={action} className="mx-auto grid w-full max-w-2xl gap-4" noValidate>
      {state?.error && <FormAlert>{state.error}</FormAlert>}
      <FormField name="name" label="Nome do cartão" placeholder="Ex.: Nubank roxinho" defaultValue={v?.name ?? card?.name} errors={fe?.name} required />
      <div className="grid grid-cols-2 gap-3">
        <FormField
          name="closing_day"
          label="Dia do fechamento"
          type="number"
          min={1}
          max={31}
          inputMode="numeric"
          defaultValue={v?.closing_day ?? card?.closing_day ?? ""}
          errors={fe?.closing_day}
          onChange={(e) => setClosing(e.target.value)}
          required
        />
        <FormField
          name="due_day"
          label="Dia do vencimento"
          type="number"
          min={1}
          max={31}
          inputMode="numeric"
          defaultValue={v?.due_day ?? card?.due_day ?? ""}
          errors={fe?.due_day}
          required
        />
      </div>
      <p className="rounded-xl bg-accent px-3.5 py-3 text-[13px] text-accent-foreground">
        {closingDay
          ? `Compras a partir do dia ${closingDay} entram na fatura do mês seguinte.`
          : "Compras feitas depois do fechamento caem na fatura do mês seguinte."}{" "}
        As parcelas seguem a mesma regra.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <FormField name="bank" label="Banco (opcional)" placeholder="Ex.: Nubank" defaultValue={v?.bank ?? card?.bank ?? ""} errors={fe?.bank} />
        <FormField
          name="last4"
          label="Últimos 4 dígitos (opcional)"
          inputMode="numeric"
          maxLength={4}
          placeholder="1234"
          defaultValue={v?.last4 ?? card?.last4 ?? ""}
          errors={fe?.last4}
        />
      </div>
      <ColorPicker name="color" defaultValue={v?.color ?? card?.color ?? "#059669"} />
      <StickyFooter>
        <SubmitButton pending={pending}>{card ? "Salvar alterações" : "Salvar cartão"}</SubmitButton>
      </StickyFooter>
    </form>
  );
}
