"use client";

import { useActionState, useState } from "react";
import { saveCategory } from "@/lib/actions/categories";
import type { Category } from "@/lib/types";
import { CategoryIcon } from "@/components/bufunfa/category-badge";
import { FormField } from "@/components/bufunfa/form-field";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { ColorPicker } from "@/components/bufunfa/color-picker";
import { IconPicker } from "@/components/bufunfa/icon-picker";
import { StickyFooter } from "@/components/bufunfa/page-header";
import { SubmitButton } from "@/components/bufunfa/submit-button";

export function CategoryForm({ category }: { category?: Category }) {
  const [state, action, pending] = useActionState(saveCategory.bind(null, category?.id ?? null), undefined);
  const fe = state?.fieldErrors;
  const v = state?.values;
  // prévia no topo acompanha o que a pessoa escolhe
  const [name, setName] = useState(String(v?.name ?? category?.name ?? ""));
  const [color, setColor] = useState(String(v?.color ?? category?.color ?? "#4F46E5"));
  const [icon, setIcon] = useState(String(v?.icon ?? category?.icon ?? "tag"));

  return (
    <form action={action} className="mx-auto grid w-full max-w-2xl gap-5" noValidate>
      <div className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-4 py-6" aria-hidden>
        <CategoryIcon color={color} icon={icon} className="size-16 rounded-2xl [&_svg]:size-8" />
        <p className="max-w-full truncate text-lg font-semibold">{name.trim() || "Nova categoria"}</p>
      </div>
      {state?.error && <FormAlert>{state.error}</FormAlert>}
      <FormField
        name="name"
        label="Nome"
        placeholder="Ex.: Pets"
        defaultValue={v?.name ?? category?.name}
        onChange={(e) => setName(e.target.value)}
        errors={fe?.name}
        required
      />
      <ColorPicker name="color" defaultValue={color} onChange={setColor} />
      <IconPicker name="icon" defaultValue={icon} color={color} onChange={setIcon} />
      {fe?.icon && <p className="-mt-3 text-xs text-destructive">{fe.icon[0]}</p>}
      <FormField
        name="monthly_budget"
        label="Orçamento do mês (opcional)"
        inputMode="decimal"
        placeholder="Ex.: 400,00"
        defaultValue={v?.monthly_budget ?? (category?.monthly_budget_cents ? (category.monthly_budget_cents / 100).toFixed(2).replace(".", ",") : "")}
        errors={fe?.monthly_budget_cents}
        hint="Quanto você quer gastar no máximo por mês nessa categoria. O Resumo avisa quando chegar perto."
      />
      <StickyFooter>
        <SubmitButton pending={pending}>{category ? "Salvar alterações" : "Salvar categoria"}</SubmitButton>
      </StickyFooter>
    </form>
  );
}
