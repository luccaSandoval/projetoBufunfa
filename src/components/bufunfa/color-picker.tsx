"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { COLOR_PALETTE } from "@/lib/category-icons";
import { cn } from "@/lib/utils";

/** Escolha de cor: paleta pronta (grade de 5) + cor livre. Envia o valor no campo `name`. */
export function ColorPicker({
  name,
  defaultValue,
  label = "Cor",
  onChange,
}: {
  name: string;
  defaultValue: string;
  label?: string;
  onChange?: (color: string) => void;
}) {
  const [value, setValue] = useState(defaultValue);
  const pick = (c: string) => {
    setValue(c);
    onChange?.(c);
  };
  const custom = !COLOR_PALETTE.some((c) => c.toLowerCase() === value.toLowerCase());
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <input type="hidden" name={name} value={value} />
      <div className="grid grid-cols-5 gap-2.5 sm:flex sm:flex-wrap">
        {COLOR_PALETTE.map((c) => {
          const on = value.toLowerCase() === c.toLowerCase();
          return (
            <button
              key={c}
              type="button"
              onClick={() => pick(c)}
              aria-label={`Cor ${c}`}
              aria-pressed={on}
              className={cn(
                "flex aspect-square w-full max-w-[52px] items-center justify-center rounded-xl ring-offset-2 ring-offset-background transition sm:size-[52px]",
                on && "ring-2 ring-foreground",
              )}
              style={{ backgroundColor: c }}
            >
              {on && <Check className="size-5 text-white" strokeWidth={3} aria-hidden />}
            </button>
          );
        })}
        <label
          className={cn(
            "relative flex aspect-square w-full max-w-[52px] cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed text-muted-foreground ring-offset-2 ring-offset-background sm:size-[52px]",
            custom && "border-solid ring-2 ring-foreground",
          )}
          style={custom ? { backgroundColor: value, borderColor: value } : undefined}
          title="Outra cor"
        >
          <input
            type="color"
            value={value}
            onChange={(e) => pick(e.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            aria-label="Escolher outra cor"
          />
          {custom ? <Check className="size-5 text-white" strokeWidth={3} aria-hidden /> : <Plus className="size-5" aria-hidden />}
        </label>
      </div>
    </fieldset>
  );
}
