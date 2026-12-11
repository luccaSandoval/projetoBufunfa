import type { Metadata } from "next";
import { NewPasswordForm } from "./new-password-form";

export const metadata: Metadata = { title: "Nova senha" };

export default function NewPasswordPage() {
  return (
    <>
      <h1 className="mb-1.5 text-[22px] font-bold tracking-tight">Crie uma senha nova</h1>
      <p className="mb-5 text-[15px] text-muted-foreground">Use pelo menos 8 caracteres, misturando letras e números.</p>
      <NewPasswordForm />
    </>
  );
}
