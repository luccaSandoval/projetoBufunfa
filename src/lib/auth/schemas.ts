import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("Informe um e-mail válido."),
  password: z.string().min(1, "Informe sua senha."),
});

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Conta pra gente como quer ser chamado.").max(60, "Nome muito longo."),
    email: z.email("Informe um e-mail válido."),
    password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres."),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "As senhas não batem.",
    path: ["confirmPassword"],
  });

export type AuthFormState = {
  error?: string;
  fieldErrors?: Partial<Record<string, string[]>>;
  /** Valores digitados (menos senhas) para não perder o que foi preenchido. */
  values?: Record<string, string>;
  /** "Esqueci minha senha": e-mail enviado. */
  sent?: boolean;
} | undefined;

export const forgotPasswordSchema = z.object({
  email: z.email("Informe um e-mail válido."),
});

export const newPasswordSchema = z
  .object({
    password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres."),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "As senhas não batem.",
    path: ["confirmPassword"],
  });
