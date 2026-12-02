import type { Metadata } from "next";
import Link from "next/link";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

type Props = { searchParams: Promise<{ next?: string; confirme?: string; erro?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next, confirme, erro } = await searchParams;

  return (
    <>
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Bem-vindo de volta</h1>
        <p className="mt-1 text-sm text-muted-foreground">Bora ver pra onde foi a bufunfa?</p>
      </div>

      <div className="grid gap-4">
        {confirme && (
          <FormAlert variant="success">Conta criada! Confirme seu e-mail pelo link que enviamos e depois entre aqui.</FormAlert>
        )}
        {erro && <FormAlert>Não foi possível concluir o login. Tente novamente.</FormAlert>}
        <LoginForm next={next} />
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-medium text-primary hover:underline">
          Criar conta grátis
        </Link>
      </p>
    </>
  );
}
