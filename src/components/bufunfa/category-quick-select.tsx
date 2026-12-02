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

  return (
    <span className={cn("relative inline-flex max-w-full", className)}>
      <select
        value={value}
        disabled={pending}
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
          "h-7 max-w-full cursor-pointer appearance-none truncate rounded-md border border-input bg-background pl-2 pr-6 text-xs outline-none transition-colors hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 dark:bg-input/30",
          !value && "border-dashed text-muted-foreground",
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
        <LoaderCircle className="pointer-events-none absolute right-1.5 top-1/2 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />
      ) : (
        <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      )}
    </span>
  );
}
