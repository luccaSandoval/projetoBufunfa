/** Estado padrão retornado pelas Server Actions de formulário. */
export type ActionState =
  | {
      error?: string;
      fieldErrors?: Partial<Record<string, string[]>>;
      /** O que foi digitado, para o formulário não perder os dados ao mostrar erros. */
      values?: Record<string, string>;
      /** Lançamentos parecidos já salvos: o formulário pede confirmação antes de salvar. */
      duplicates?: { id: string; title: string; amount_cents: number; purchase_date: string; source: string }[];
    }
  | undefined;

/** Campos de texto do formulário (ignora campos internos do Next.js). */
export function formValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$")) values[key] = value;
  }
  return values;
}

/** Texto de checkbox de formulário → boolean. */
export function formBool(value: FormDataEntryValue | null): boolean {
  return value === "on" || value === "true" || value === "1";
}

/** Texto vazio → null. */
export function formText(value: FormDataEntryValue | null): string | null {
  const s = typeof value === "string" ? value.trim() : "";
  return s ? s : null;
}
