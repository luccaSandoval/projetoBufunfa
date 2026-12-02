"use client";

import { useState } from "react";
import { CATEGORY_ICONS } from "@/lib/category-icons";
import { cn } from "@/lib/utils";

/** Grade de ícones do Lucide para categorias. Envia o nome do ícone no campo `name`. */
export function IconPicker({ name, defaultValue }: { name: string; defaultValue: string }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium">Ícone</legend>
      <input type="hidden" name={name} value={value} />
      <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-10">
        {Object.entries(CATEGORY_ICONS).map(([iconName, Icon]) => (
          <button
            key={iconName}
            type="button"
            onClick={() => setValue(iconName)}
            aria-label={iconName}
            aria-pressed={value === iconName}
            className={cn(
              "flex aspect-square items-center justify-center rounded-lg border transition-colors hover:bg-muted",
              value === iconName && "border-primary bg-primary/10 text-primary",
            )}
          >
            <Icon className="size-4" aria-hidden />
          </button>
        ))}
      </div>
    </fieldset>
  );
}
