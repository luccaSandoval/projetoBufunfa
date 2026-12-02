"use client";

import { useActionState } from "react";
import Link from "next/link";
import { saveCard } from "@/lib/actions/cards";
import type { Card } from "@/lib/types";
import { FormField } from "@/components/bufunfa/form-field";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { ColorPicker } from "@/components/bufunfa/color-picker";
import { SubmitButton } from "@/components/bufunfa/submit-button";
import { buttonVariants } from "@/components/ui/button";

export function CardForm({ card }: { card?: Card }) {
  const [state, action, pending] = useActionState(saveCard.bind(null, card?.id ?? null), undefined);
  const fe = state?.fieldErrors;
  const v = state?.values;

  return (
    <form action={action} className="grid max-w-lg gap-5" noValidate>
      {state?.error && <FormAlert>{state.error}</FormAlert>}
      <FormField name="name" label="Nome do cartão" placeholder="Ex.: Nubank roxinho" defaultValue={v?.name ?? card?.name} errors={fe?.name} required />
      <div className="grid gap-5 sm:grid-cols-2">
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
      <div className="grid grid-cols-2 gap-5">
        <FormField
          name="closing_day"
          label="Dia do fechamento"
          type="number"
          min={1}
          max={31}
          inputMode="numeric"
          defaultValue={v?.closing_day ?? card?.closing_day ?? ""}
          errors={fe?.closing_day}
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
      <p className="-mt-2 text-xs text-muted-foreground">
        Compras feitas depois do fechamento caem na fatura do mês seguinte. A gente calcula isso sozinho.
      </p>
      <ColorPicker name="color" defaultValue={v?.color ?? card?.color ?? "#059669"} />
      <div className="flex gap-2">
        <SubmitButton pending={pending}>{card ? "Salvar alterações" : "Cadastrar cartão"}</SubmitButton>
        <Link href="/cartoes" className={buttonVariants({ variant: "ghost", size: "lg", className: "h-10" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
