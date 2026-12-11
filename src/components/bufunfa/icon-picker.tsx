"use client";

import { useState, type CSSProperties } from "react";
import { CATEGORY_ICONS } from "@/lib/category-icons";
import { cn } from "@/lib/utils";

/** Grade de ícones do Lucide para categorias. Envia o nome do ícone no campo `name`. */
export function IconPicker({
  name,
  defaultValue,
  color = "#059669",
  onChange,
}: {
  name: string;
  defaultValue: string;
  /** Cor da categoria: pinta o ícone escolhido. */
  color?: string;
  onChange?: (icon: string) => void;
}) {
  const [value, setValue] = useState(defaultValue);
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1.5 text-sm font-medium">Ícone</legend>
      <input type="hidden" name={name} value={value} />
      <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
        {Object.entries(CATEGORY_ICONS).map(([iconName, Icon]) => {
          const on = value === iconName;
          return (
            <button
              key={iconName}
              type="button"
              onClick={() => {
                setValue(iconName);
                onChange?.(iconName);
              }}
              aria-label={iconName}
              aria-pressed={on}
              className={cn(
                "flex aspect-square min-h-11 items-center justify-center rounded-xl border bg-card text-muted-foreground transition-colors hover:bg-muted",
                on && "border-2",
              )}
              style={
                on
                  ? ({ backgroundColor: `color-mix(in oklab, ${color} 12%, var(--card))`, borderColor: color, color } as CSSProperties)
                  : undefined
              }
            >
              <Icon className="size-5" aria-hidden />
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
