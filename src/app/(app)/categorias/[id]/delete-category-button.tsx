"use client";

import { Trash2 } from "lucide-react";
import { deleteCategory } from "@/lib/actions/categories";
import { Button } from "@/components/ui/button";

export function DeleteCategoryButton({ categoryId }: { categoryId: string }) {
  return (
    <form
      action={deleteCategory.bind(null, categoryId)}
      onSubmit={(e) => {
        if (!confirm("Excluir esta categoria? Os lançamentos dela ficam como \"Sem categoria\".")) e.preventDefault();
      }}
    >
      <Button type="submit" variant="destructive" size="lg" className="w-full justify-start">
        <Trash2 aria-hidden /> Excluir categoria
      </Button>
    </form>
  );
}
