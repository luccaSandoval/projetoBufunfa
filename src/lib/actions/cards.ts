"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { formText, formValues, type ActionState } from "./result";

const day = (label: string) =>
  z.coerce.number({ error: `Informe o dia de ${label}.` }).int().min(1, `Dia de ${label} entre 1 e 31.`).max(31, `Dia de ${label} entre 1 e 31.`);

const cardSchema = z.object({
  name: z.string().trim().min(1, "Dê um nome ao cartão.").max(40, "Nome muito longo."),
  bank: z.string().trim().max(40).nullable(),
  last4: z.string().regex(/^\d{4}$/, "Use exatamente 4 números.").nullable(),
  closing_day: day("fechamento"),
  due_day: day("vencimento"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida."),
});

export async function saveCard(cardId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = cardSchema.safeParse({
    name: formData.get("name"),
    bank: formText(formData.get("bank")),
    last4: formText(formData.get("last4")),
    closing_day: formData.get("closing_day"),
    due_day: formData.get("due_day"),
    color: formData.get("color"),
  });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values: formValues(formData) };

  const supabase = await createClient();
  const { error } = cardId
    ? await supabase.from("cards").update(parsed.data).eq("id", cardId)
    : await supabase.from("cards").insert({ ...parsed.data, user_id: user.id });
  if (error) return { error: "Não foi possível salvar o cartão. Tente novamente.", values: formValues(formData) };

  revalidatePath("/cartoes");
  revalidatePath("/lancamentos");
  redirect("/cartoes");
}

export async function setCardArchived(cardId: string, archived: boolean) {
  const supabase = await createClient();
  await supabase.from("cards").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", cardId);
  revalidatePath("/cartoes");
  redirect("/cartoes");
}

/** Exclui só cartões sem lançamentos (os lançamentos seriam apagados junto). */
export async function deleteCard(cardId: string): Promise<ActionState> {
  const supabase = await createClient();
  const { count } = await supabase.from("transactions").select("id", { count: "exact", head: true }).eq("card_id", cardId);
  if ((count ?? 0) > 0) {
    return { error: "Esse cartão tem lançamentos. Arquive em vez de excluir para não perder o histórico." };
  }
  const { error } = await supabase.from("cards").delete().eq("id", cardId);
  if (error) return { error: "Não foi possível excluir o cartão." };
  revalidatePath("/cartoes");
  redirect("/cartoes");
}
