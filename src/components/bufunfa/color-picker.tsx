"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { COLOR_PALETTE } from "@/lib/category-icons";
import { cn } from "@/lib/utils";

/** Escolha de cor: paleta pronta + cor livre. Envia o valor no campo `name`. */
export function ColorPicker({ name, defaultValue, label = "Cor" }: { name: string; defaultValue: string; label?: string }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <input type="hidden" name={name} value={value} />
      <div className="flex flex-wrap gap-2">
        {COLOR_PALETTE.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setValue(c)}
            aria-label={`Cor ${c}`}
            aria-pressed={value === c}
            className={cn(
              "flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition",
              value === c && "ring-2 ring-foreground",
            )}
            style={{ backgroundColor: c }}
          >
            {value === c && <Check className="size-4 text-white" aria-hidden />}
          </button>
        ))}
        <label
          className="relative flex size-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border text-[10px] text-muted-foreground"
          title="Outra cor"
        >
          <input
            type="color"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            aria-label="Escolher outra cor"
          />
          +
        </label>
      </div>
    </fieldset>
  );
}
