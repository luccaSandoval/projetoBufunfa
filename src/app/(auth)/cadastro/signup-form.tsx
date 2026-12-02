"use client";

import { useActionState } from "react";
import { LoaderCircle, UserPlus } from "lucide-react";
import { signup } from "@/lib/auth/actions";
import { FormField } from "@/components/bufunfa/form-field";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { Button } from "@/components/ui/button";

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);

  return (
    <form action={action} className="grid gap-4" noValidate>
      {state?.error && <FormAlert>{state.error}</FormAlert>}
      <FormField
        name="name"
        label="Como quer ser chamado?"
        autoComplete="given-name"
        placeholder="Seu nome"
        defaultValue={state?.values?.name}
        errors={state?.fieldErrors?.name}
        required
      />
      <FormField
        name="email"
        label="E-mail"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="voce@exemplo.com"
        defaultValue={state?.values?.email}
        errors={state?.fieldErrors?.email}
        required
      />
      <FormField
        name="password"
        label="Senha"
        type="password"
        autoComplete="new-password"
        hint="Pelo menos 8 caracteres."
        errors={state?.fieldErrors?.password}
        required
      />
      <FormField
        name="confirmPassword"
        label="Confirme a senha"
        type="password"
        autoComplete="new-password"
        errors={state?.fieldErrors?.confirmPassword}
        required
      />
      <Button type="submit" size="lg" className="h-10" disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <UserPlus aria-hidden />}
        {pending ? "Criando conta..." : "Criar conta"}
      </Button>
    </form>
  );
}
