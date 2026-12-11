"use client";

import { useActionState } from "react";
import { Check, LoaderCircle, Lock } from "lucide-react";
import { updatePassword } from "@/lib/auth/actions";
import { FormField } from "@/components/bufunfa/form-field";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { Button } from "@/components/ui/button";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, undefined);

  return (
    <form action={action} className="grid gap-4" noValidate>
      {state?.error && <FormAlert>{state.error}</FormAlert>}
      <FormField
        name="password"
        label="Nova senha"
        icon={Lock}
        type="password"
        autoComplete="new-password"
        errors={state?.fieldErrors?.password}
        required
      />
      <FormField
        name="confirmPassword"
        label="Repita a nova senha"
        icon={Lock}
        type="password"
        autoComplete="new-password"
        errors={state?.fieldErrors?.confirmPassword}
        required
      />
      <Button type="submit" size="xl" className="mt-2" disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Check aria-hidden />}
        {pending ? "Salvando..." : "Salvar senha nova"}
      </Button>
    </form>
  );
}
