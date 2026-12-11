"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { deleteCard } from "@/lib/actions/cards";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { Button } from "@/components/ui/button";

export function DeleteCardButton({ cardId }: { cardId: string }) {
  const [state, action, pending] = useActionState(deleteCard.bind(null, cardId), undefined);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("Excluir este cartão de vez? Essa ação não pode ser desfeita.")) e.preventDefault();
      }}
      className="grid gap-2"
    >
      {state?.error && <FormAlert>{state.error}</FormAlert>}
      <Button type="submit" variant="destructive" size="lg" className="w-full justify-start" disabled={pending}>
        <Trash2 aria-hidden /> Excluir cartão
      </Button>
    </form>
  );
}
