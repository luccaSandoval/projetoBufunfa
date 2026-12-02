"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { CategoryPicker } from "@/components/bufunfa/category-picker";
import { setTransactionCategory } from "@/lib/actions/transactions";
import type { Category } from "@/lib/types";

/** Pílula com a categoria do lançamento: troca (ou cria) a categoria sem sair da lista. */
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
    <CategoryPicker
      variant="pill"
      categories={categories}
      value={value}
      pending={pending}
      aria-label="Categoria"
      className={className}
      onValueChange={(next) =>
        startTransition(async () => {
          setValue(next);
          const res = await setTransactionCategory(transactionId, next || null);
          if (res.error) toast.error(res.error);
        })
      }
    />
  );
}
