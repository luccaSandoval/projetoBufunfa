"use client";

import { useActionState } from "react";
import Link from "next/link";
import { LoaderCircle, Lock, LogIn, Mail } from "lucide-react";
import { login } from "@/lib/auth/actions";
import { FormField } from "@/components/bufunfa/form-field";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { Button } from "@/components/ui/button";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, undefined);

  return (
    <form action={action} className="grid gap-4" noValidate>
      {state?.error && <FormAlert>{state.error}</FormAlert>}
      <input type="hidden" name="next" value={next ?? ""} />
      <FormField
        name="email"
        label="E-mail"
        icon={Mail}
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
        icon={Lock}
        type="password"
        autoComplete="current-password"
        errors={state?.fieldErrors?.password}
        required
      />
      <Link href="/esqueci-senha" className="-mt-2 justify-self-end py-1 text-sm font-semibold text-primary hover:underline">
        Esqueci minha senha
      </Link>
      <Button type="submit" size="xl" disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <LogIn aria-hidden />}
        {pending ? "Entrando..." : "Entrar"}
      </Button>
    </form>
  );
}
