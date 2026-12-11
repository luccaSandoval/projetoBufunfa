import type { Metadata } from "next";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Criar conta" };

export default function CadastroPage() {
  return (
    <>
      <h1 className="sr-only">Criar conta no Bufunfa</h1>

      <SignupForm />
    </>
  );
}
