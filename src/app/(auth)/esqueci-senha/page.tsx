import type { Metadata } from "next";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="mb-1.5 text-[22px] font-bold tracking-tight">Esqueci minha senha</h1>
      <p className="mb-5 text-[15px] text-muted-foreground">Informe o e-mail da sua conta e a gente manda um link para você criar uma senha nova.</p>
      <ForgotPasswordForm />
    </>
  );
}
