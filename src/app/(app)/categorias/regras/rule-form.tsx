"use client";

import { useActionState, useState, useTransition } from "react";
import { Loader2, Save, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { applyRule, deleteRule, saveRule } from "@/lib/actions/rules";
import type { MerchantRule } from "@/lib/import/categorize";
import type { Category } from "@/lib/types";
import { NativeSelect } from "@/components/bufunfa/native-select";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const MATCH_LABELS = {
  contains: "contém",
  starts_with: "começa com",
  exact: "é exatamente",
} as const;

/** Formulário de uma regra: usado para criar (sem `rule`) e para editar cada regra da lista. */
export function RuleForm({ rule, categories }: { rule?: MerchantRule; categories: Category[] }) {
  const [state, action, pending] = useActionState(saveRule.bind(null, rule?.id ?? null), undefined);
  const [busy, startBusy] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fe = state?.fieldErrors;
  const v = state?.values;

  function apply() {
    if (!rule) return;
    startBusy(async () => {
      const res = await applyRule(rule.id);
      if ("error" in res) toast.error(res.error);
      else if (res.updated === 0) toast.info("Nenhum lançamento precisou mudar: já estava tudo certo.");
      else toast.success(`${res.updated} lançamento(s) atualizado(s) com essa regra.`);
    });
  }

  function remove() {
    if (!rule) return;
    if (!confirmDelete) return setConfirmDelete(true);
    startBusy(async () => {
      await deleteRule(rule.id);
      toast.success("Regra excluída. Os lançamentos já alterados continuam como estão.");
    });
  }

  const id = (name: string) => `${rule?.id ?? "nova"}-${name}`;

  return (
    <form action={action} className="grid gap-3" noValidate>
      {state?.error && <FormAlert>{state.error}</FormAlert>}
      {state?.ok && rule && <FormAlert variant="success">{state.ok}</FormAlert>}

      <div className="grid gap-3 sm:grid-cols-[9rem_1fr]">
        <div className="grid gap-1.5">
          <Label htmlFor={id("match")}>Quando a descrição</Label>
          <NativeSelect id={id("match")} name="match_type" defaultValue={v?.match_type ?? rule?.match_type ?? "contains"}>
            {Object.entries(MATCH_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={id("pattern")}>Texto</Label>
          <Input
            id={id("pattern")}
            name="pattern"
            defaultValue={v?.pattern ?? rule?.pattern ?? ""}
            placeholder="Ex.: UBER"
            className="h-10 uppercase"
            aria-invalid={fe?.pattern ? true : undefined}
          />
          {fe?.pattern && <p className="text-xs text-destructive">{fe.pattern[0]}</p>}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor={id("name")}>Mostrar como (opcional)</Label>
          <Input
            id={id("name")}
            name="display_name"
            defaultValue={v?.display_name ?? rule?.display_name ?? ""}
            placeholder="Ex.: Uber"
            className="h-10"
            aria-invalid={fe?.display_name ? true : undefined}
          />
          {fe?.display_name && <p className="text-xs text-destructive">{fe.display_name[0]}</p>}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={id("category")}>Categoria (opcional)</Label>
          <NativeSelect id={id("category")} name="category_id" defaultValue={v?.category_id ?? rule?.category_id ?? ""}>
            <option value="">Não mudar a categoria</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || busy} className="h-9">
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {rule ? "Salvar" : "Criar regra"}
        </Button>
        {rule && (
          <>
            <Button type="button" variant="outline" onClick={apply} disabled={pending || busy} className="h-9">
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Wand2 aria-hidden />}
              Aplicar aos lançamentos antigos
            </Button>
            <Button type="button" variant={confirmDelete ? "destructive" : "ghost"} onClick={remove} disabled={pending || busy} className="h-9">
              <Trash2 aria-hidden />
              {confirmDelete ? "Confirmar exclusão" : "Excluir"}
            </Button>
          </>
        )}
      </div>
    </form>
  );
}
