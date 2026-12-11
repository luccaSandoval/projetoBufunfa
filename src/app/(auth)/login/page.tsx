import type { Metadata } from "next";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

type Props = { searchParams: Promise<{ next?: string; confirme?: string; erro?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next, confirme, erro } = await searchParams;

  return (
    <>
      <h1 className="sr-only">Entrar no Bufunfa</h1>

      <div className="grid gap-4">
        {confirme && (
          <FormAlert variant="success">Conta criada! Confirme seu e-mail pelo link que enviamos e depois entre aqui.</FormAlert>
        )}
        {erro && <FormAlert>Não foi possível concluir o login. Tente novamente.</FormAlert>}
        <LoginForm next={next} />
      </div>
    </>
  );
}
