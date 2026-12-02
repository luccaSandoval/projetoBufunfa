"use client";

import { useActionState } from "react";
import Link from "next/link";
import { saveCategory } from "@/lib/actions/categories";
import type { Category } from "@/lib/types";
import { FormField } from "@/components/bufunfa/form-field";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { ColorPicker } from "@/components/bufunfa/color-picker";
import { IconPicker } from "@/components/bufunfa/icon-picker";
import { SubmitButton } from "@/components/bufunfa/submit-button";
import { buttonVariants } from "@/components/ui/button";

export function CategoryForm({ category }: { category?: Category }) {
  const [state, action, pending] = useActionState(saveCategory.bind(null, category?.id ?? null), undefined);
  const fe = state?.fieldErrors;
  const v = state?.values;

  return (
    <form action={action} className="grid max-w-lg gap-5" noValidate>
      {state?.error && <FormAlert>{state.error}</FormAlert>}
      <FormField name="name" label="Nome" placeholder="Ex.: Pets" defaultValue={v?.name ?? category?.name} errors={fe?.name} required />
      <FormField
        name="monthly_budget"
        label="Orçamento mensal (opcional)"
        inputMode="decimal"
        placeholder="Ex.: 400,00"
        defaultValue={v?.monthly_budget ?? (category?.monthly_budget_cents ? (category.monthly_budget_cents / 100).toFixed(2).replace(".", ",") : "")}
        errors={fe?.monthly_budget_cents}
        hint="Quanto você quer gastar no máximo por mês nessa categoria. O Resumo avisa quando chegar perto."
      />
      <ColorPicker name="color" defaultValue={v?.color ?? category?.color ?? "#6366f1"} />
      <IconPicker name="icon" defaultValue={v?.icon ?? category?.icon ?? "tag"} />
      {fe?.icon && <p className="-mt-3 text-xs text-destructive">{fe.icon[0]}</p>}
      <div className="flex gap-2">
        <SubmitButton pending={pending}>{category ? "Salvar alterações" : "Criar categoria"}</SubmitButton>
        <Link href="/categorias" className={buttonVariants({ variant: "ghost", size: "lg", className: "h-10" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
