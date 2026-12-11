"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteTransaction } from "@/lib/actions/transactions";
import type { InstallmentScope } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Picker } from "@/components/bufunfa/picker";

type Props = { id: string; installment: { number: number; total: number } | null };

export function DeleteTransaction({ id, installment }: Props) {
  const [scope, setScope] = useState<InstallmentScope>("one");

  const confirmText = !installment
    ? "Excluir este lançamento?"
    : scope === "all"
      ? `Excluir TODAS as ${installment.total} parcelas desta compra?`
      : scope === "following"
        ? `Excluir a parcela ${installment.number} e as próximas?`
        : `Excluir só a parcela ${installment.number}/${installment.total}?`;

  return (
    <form
      action={deleteTransaction.bind(null, id)}
      onSubmit={(e) => {
        if (!confirm(`${confirmText} Essa ação não pode ser desfeita.`)) e.preventDefault();
      }}
      className="grid gap-2 sm:grid-cols-[1fr_auto]"
    >
      {installment ? (
        <Picker
          name="scope"
          value={scope}
          onValueChange={(next) => setScope(next as InstallmentScope)}
          aria-label="Quais parcelas excluir"
          options={[
            { value: "one", label: `Só esta parcela (${installment.number}/${installment.total})` },
            { value: "following", label: "Esta e as próximas" },
            { value: "all", label: "Todas as parcelas" },
          ]}
        />
      ) : (
        <input type="hidden" name="scope" value="one" />
      )}
      <Button type="submit" variant="destructive" size="lg" className={installment ? "" : "w-full justify-start sm:col-span-2"}>
        <Trash2 aria-hidden /> Excluir
      </Button>
    </form>
  );
}
