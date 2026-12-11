"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowLeft, LoaderCircle, Mail, Send } from "lucide-react";
import { requestPasswordReset } from "@/lib/auth/actions";
import { FormField } from "@/components/bufunfa/form-field";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { Button, buttonVariants } from "@/components/ui/button";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);

  if (state?.sent) {
    return (
      <div className="grid gap-4">
        <FormAlert variant="success">
          Se existir uma conta com <strong>{state.values?.email}</strong>, o link para criar a senha nova já está a caminho. Confira a caixa de entrada e o spam.
        </FormAlert>
        <Link href="/login" className={buttonVariants({ variant: "outline", size: "xl" })}>
          <ArrowLeft aria-hidden />
          Voltar para entrar
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-4" noValidate>
      {state?.error && <FormAlert>{state.error}</FormAlert>}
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
      <Button type="submit" size="xl" disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Send aria-hidden />}
        {pending ? "Enviando..." : "Enviar link"}
      </Button>
      <Link href="/login" className="justify-self-center py-1 text-sm font-semibold text-primary hover:underline">
        Lembrei a senha
      </Link>
    </form>
  );
}
