"use client";

import { useOptimistic, useTransition } from "react";
import { ChevronDown, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { setTransactionCategory } from "@/lib/actions/transactions";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Seletor compacto de categoria direto na linha do lançamento. */
export function CategoryQuickSelect({
  transactionId,
  categoryId,
  categories,
  className,
}: {
  transactionId: string;
  categoryId: string | null;
  categories: Category[];
  className?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useOptimistic(categoryId ?? "");
  // a pílula ganha a cor da categoria escolhida (fundo clarinho, borda um pouco mais forte)
  const color = categories.find((c) => c.id === value)?.color;
  const pill = color ? { backgroundColor: `${color}26`, borderColor: `${color}66` } : undefined;

  return (
    <span className={cn("relative inline-flex max-w-full", className)}>
      <select
        value={value}
        disabled={pending}
        style={pill}
        aria-label="Categoria do lançamento"
        onChange={(e) => {
          const next = e.target.value;
          startTransition(async () => {
            setValue(next);
            const res = await setTransactionCategory(transactionId, next || null);
            if (res.error) toast.error(res.error);
          });
        }}
        className={cn(
          "h-7 max-w-full cursor-pointer appearance-none truncate rounded-full border pl-3 pr-7 text-xs font-medium text-foreground shadow-xs outline-none transition-[filter,box-shadow] hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 dark:hover:brightness-125",
          !value && "border-dashed border-muted-foreground/50 bg-muted text-muted-foreground",
        )}
      >
        <option value="">Sem categoria</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      {pending ? (
        <LoaderCircle className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />
      ) : (
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      )}
    </span>
  );
}
