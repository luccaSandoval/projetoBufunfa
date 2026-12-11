"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { forgotPasswordSchema, loginSchema, newPasswordSchema, signupSchema, type AuthFormState } from "./schemas";

/** Traduz as mensagens de erro mais comuns do Supabase Auth. */
function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("already registered") || m.includes("already exists"))
    return "Já existe uma conta com esse e-mail. Que tal entrar?";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail antes de entrar (veja sua caixa de entrada).";
  if (m.includes("password") && (m.includes("weak") || m.includes("at least")))
    return "Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.";
  if (m.includes("same") && m.includes("password")) return "A nova senha precisa ser diferente da atual.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Muitas tentativas seguidas. Espere um pouquinho e tente de novo.";
  return "Não deu certo agora. Tente novamente em instantes.";
}

/**
 * URL pública do app: usa a origem da própria requisição (funciona em localhost,
 * previews e produção) e cai para NEXT_PUBLIC_SITE_URL só se ela faltar.
 */
async function getSiteUrl(): Promise<string> {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

/** Só aceita caminhos internos (evita redirecionamento para outro site). */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/resumo";
}

export async function login(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = { email: String(formData.get("email") ?? ""), password: String(formData.get("password") ?? "") };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values: { email: raw.email } };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: translateAuthError(error.message), values: { email: raw.email } };

  redirect(safeNext(formData.get("next")));
}

export async function signup(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  };
  const values = { name: raw.name, email: raw.email };
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };

  const siteUrl = await getSiteUrl();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.name },
      emailRedirectTo: `${siteUrl}/auth/callback?next=/resumo`,
    },
  });
  if (error) return { error: translateAuthError(error.message), values };

  // Com "Confirm email" ligado no Supabase, não vem sessão: avisa para checar o e-mail.
  if (!data.session) redirect("/login?confirme=1");

  redirect("/resumo?bemvindo=1");
}

/**
 * "Esqueci minha senha": manda o e-mail com o link para criar uma senha nova.
 * A resposta é sempre a mesma, exista ou não a conta (não revela quem tem cadastro).
 */
export async function requestPasswordReset(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = { email: String(formData.get("email") ?? "") };
  const parsed = forgotPasswordSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values: raw };

  const siteUrl = await getSiteUrl();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl}/auth/callback?next=/nova-senha`,
  });
  // limite de envios é o único erro que vale contar; o resto cai na mensagem padrão
  if (error && /rate limit|too many/i.test(error.message)) return { error: translateAuthError(error.message), values: raw };

  return { sent: true, values: raw };
}

/** Nova senha, depois de entrar pelo link do e-mail (a sessão já existe nesse ponto). */
export async function updatePassword(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = { password: String(formData.get("password") ?? ""), confirmPassword: String(formData.get("confirmPassword") ?? "") };
  const parsed = newPasswordSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: translateAuthError(error.message) };

  redirect("/resumo?senha=1");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
