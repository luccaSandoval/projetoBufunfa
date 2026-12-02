"use client";

import type { ComponentProps } from "react";
import { Tag } from "lucide-react";
import { toast } from "sonner";
import { Picker, type PickerOption } from "@/components/bufunfa/picker";
import { createCategoryQuick } from "@/lib/actions/categories";
import type { Category } from "@/lib/types";

/** Categorias como opções do seletor, com a opção vazia ("Sem categoria") no topo. */
export function categoryOptions(categories: Pick<Category, "id" | "name" | "color" | "icon">[], emptyLabel: string | null = "Sem categoria"): PickerOption[] {
  const list: PickerOption[] = categories.map((c) => ({ value: c.id, label: c.name, color: c.color, categoryIcon: c.icon }));
  return emptyLabel ? [{ value: "", label: emptyLabel, icon: Tag, muted: true }, ...list] : list;
}

type Props = Omit<ComponentProps<typeof Picker>, "options" | "create"> & {
  categories: Pick<Category, "id" | "name" | "color" | "icon">[];
  /** Texto da opção vazia; null tira a opção. */
  emptyLabel?: string | null;
  /** Mostra o "Criar categoria" no rodapé (não use em filtros). */
  allowCreate?: boolean;
  /** Avisado quando uma categoria nova é criada aqui. */
  onCategoryCreated?: (option: PickerOption) => void;
};

/** Seletor de categoria padrão, com criação rápida opcional. */
export function CategoryPicker({ categories, emptyLabel = "Sem categoria", allowCreate = true, onCategoryCreated, ...props }: Props) {
  return (
    <Picker
      {...props}
      searchable
      options={categoryOptions(categories, emptyLabel)}
      create={
        allowCreate
          ? {
              label: "Criar categoria",
              onCreate: async (name, color) => {
                const res = await createCategoryQuick({ name, color });
                if ("error" in res) {
                  toast.error(res.error);
                  return null;
                }
                toast.success(`Categoria "${res.category.name}" criada.`);
                const option = { value: res.category.id, label: res.category.name, color: res.category.color, categoryIcon: res.category.icon };
                onCategoryCreated?.(option);
                return option;
              },
            }
          : undefined
      }
    />
  );
}
