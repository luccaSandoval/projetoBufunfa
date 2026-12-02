"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { CATEGORY_ICON_NAMES } from "@/lib/category-icons";
import { formValues, type ActionState } from "./result";

const categorySchema = z.object({
  name: z.string().trim().min(1, "Dê um nome à categoria.").max(40, "Nome muito longo."),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida."),
  icon: z.string().refine((v) => CATEGORY_ICON_NAMES.includes(v), "Escolha um ícone."),
});

export async function saveCategory(categoryId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    color: formData.get("color"),
    icon: formData.get("icon"),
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
