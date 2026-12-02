import type { ComponentProps } from "react";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "./native-select";

type Props = ComponentProps<typeof NativeSelect> & { name: string; label: string; errors?: string[]; hint?: string };

export function SelectField({ name, label, errors, hint, id, children, ...props }: Props) {
  const selectId = id ?? name;
  const hasError = Boolean(errors?.length);
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={selectId}>{label}</Label>
      <NativeSelect id={selectId} name={name} aria-invalid={hasError || undefined} {...props}>
        {children}
      </NativeSelect>
      {hint && !hasError && <p className="text-xs text-muted-foreground">{hint}</p>}
      {hasError && <p className="text-xs text-destructive">{errors![0]}</p>}
    </div>
  );
}
