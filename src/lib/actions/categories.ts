"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { CATEGORY_ICON_NAMES } from "@/lib/category-icons";
import { parseBRLToCents } from "@/lib/money";
import { formValues, type ActionState } from "./result";

const categorySchema = z.object({
  name: z.string().trim().min(1, "Dê um nome à categoria.").max(40, "Nome muito longo."),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida."),
  icon: z.string().refine((v) => CATEGORY_ICON_NAMES.includes(v), "Escolha um ícone."),
  monthly_budget_cents: z
    .number({ error: "Informe um valor válido, ex.: 400,00." })
    .int()
    .positive("O orçamento precisa ser maior que zero.")
    .nullable(),
});

/** Campo vazio = sem orçamento; texto inválido vira NaN para o zod acusar. */
function readBudget(value: FormDataEntryValue | null): number | null {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return null;
  return parseBRLToCents(text) ?? Number.NaN;
}

export async function saveCategory(categoryId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    color: formData.get("color"),
    icon: formData.get("icon"),
    monthly_budget_cents: readBudget(formData.get("monthly_budget")),
  });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values: formValues(formData) };

  const supabase = await createClient();
  const { error } = categoryId
    ? await supabase.from("categories").update(parsed.data).eq("id", categoryId)
    : await supabase.from("categories").insert({ ...parsed.data, user_id: user.id });

  if (error) {
    if (error.code === "23505") return { fieldErrors: { name: ["Você já tem uma categoria com esse nome."] } , values: formValues(formData) };
    return { error: "Não foi possível salvar a categoria.", values: formValues(formData) };
  }

  revalidatePath("/categorias");
  revalidatePath("/lancamentos");
  revalidatePath("/resumo");
  redirect("/categorias");
}

/** Exclui a categoria; os lançamentos dela ficam "Sem categoria". */
export async function deleteCategory(categoryId: string) {
  const supabase = await createClient();
  await supabase.from("categories").delete().eq("id", categoryId);
  revalidatePath("/categorias");
  revalidatePath("/lancamentos");
  redirect("/categorias");
}
