"use client";

import type { ComponentProps } from "react";
import { Label } from "@/components/ui/label";
import { Picker } from "./picker";

type Props = Omit<ComponentProps<typeof Picker>, "id" | "invalid"> & { name: string; label: string; errors?: string[]; hint?: string; id?: string };

/** Campo de formulário com rótulo + seletor padrão (Picker) + mensagem de erro/dica. */
export function SelectField({ name, label, errors, hint, id, ...props }: Props) {
  const selectId = id ?? name;
  const hasError = Boolean(errors?.length);
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={selectId}>{label}</Label>
      <Picker id={selectId} name={name} invalid={hasError} {...props} />
      {hint && !hasError && <p className="text-xs text-muted-foreground">{hint}</p>}
      {hasError && <p className="text-xs text-destructive">{errors![0]}</p>}
    </div>
  );
}
