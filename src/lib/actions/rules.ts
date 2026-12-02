"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { matchRule, type MerchantRule } from "@/lib/import/categorize";
import { normalize } from "@/lib/import/text";
import { formText, formValues, type ActionState } from "./result";

const ruleSchema = z
  .object({
    pattern: z.string().min(2, "Use pelo menos 2 letras.").max(120, "Texto muito longo."),
    match_type: z.enum(["contains", "starts_with", "exact"]),
    display_name: z.string().max(80, "Nome muito longo.").nullable(),
    category_id: z.uuid().nullable(),
  })
  .refine((r) => r.display_name || r.category_id, {
    message: "Escolha um nome amigável ou uma categoria (ou os dois).",
    path: ["display_name"],
  });

export type RuleActionState = (NonNullable<ActionState> & { ok?: string }) | undefined;

function revalidateRules() {
  revalidatePath("/categorias/regras");
  revalidatePath("/importar");
}

/** Cria (ruleId = null) ou edita uma regra de estabelecimento. */
export async function saveRule(ruleId: string | null, _prev: RuleActionState, formData: FormData): Promise<RuleActionState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = ruleSchema.safeParse({
    pattern: normalize(String(formData.get("pattern") ?? "")),
    match_type: formData.get("match_type") ?? "contains",
    display_name: formText(formData.get("display_name")),
    category_id: formText(formData.get("category_id")),
  });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values: formValues(formData) };

  const supabase = await createClient();
  const { error } = ruleId
    ? await supabase.from("merchant_rules").update(parsed.data).eq("id", ruleId)
    : await supabase.from("merchant_rules").insert({ ...parsed.data, user_id: user.id });
  if (error) {
    if (error.code === "23505") return { fieldErrors: { pattern: ["Já existe uma regra com esse texto."] }, values: formValues(formData) };
    return { error: "Não foi possível salvar a regra.", values: formValues(formData) };
  }

  revalidateRules();
  return { ok: ruleId ? "Regra salva." : "Regra criada." };
}

export async function deleteRule(ruleId: string) {
  const supabase = await createClient();
  await supabase.from("merchant_rules").delete().eq("id", ruleId);
  revalidateRules();
}

/**
 * Aplica a regra aos lançamentos que já existem (nome amigável e/ou categoria).
 * Devolve quantos lançamentos foram alterados.
 */
export async function applyRule(ruleId: string): Promise<{ updated: number } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();

  const { data: rule } = await supabase
    .from("merchant_rules")
    .select("id, pattern, match_type, display_name, category_id")
    .eq("id", ruleId)
    .maybeSingle();
  if (!rule) return { error: "Regra não encontrada." };

  type Row = { id: string; description_original: string; display_name: string | null; category_id: string | null };
  const toUpdate: string[] = [];
  for (let from = 0; from < 100_000; from += 1000) {
    const { data, error } = await supabase
      .from("transactions")
      .select("id, description_original, display_name, category_id")
      .order("id")
      .range(from, from + 999);
    if (error) return { error: "Não foi possível ler os lançamentos." };
    for (const t of data as Row[]) {
      if (!matchRule(t.description_original, [rule as MerchantRule])) continue;
      const nameChanges = rule.display_name && t.display_name !== rule.display_name;
      const categoryChanges = rule.category_id && t.category_id !== rule.category_id;
      if (nameChanges || categoryChanges) toUpdate.push(t.id);
    }
    if (data.length < 1000) break;
  }

  const patch: { display_name?: string; category_id?: string } = {};
  if (rule.display_name) patch.display_name = rule.display_name;
  if (rule.category_id) patch.category_id = rule.category_id;
  for (let i = 0; i < toUpdate.length; i += 200) {
    const { error } = await supabase.from("transactions").update(patch).in("id", toUpdate.slice(i, i + 200));
    if (error) return { error: "Não foi possível atualizar todos os lançamentos." };
  }

  revalidatePath("/lancamentos");
  revalidatePath("/resumo");
  revalidatePath("/faturas");
  return { updated: toUpdate.length };
}
