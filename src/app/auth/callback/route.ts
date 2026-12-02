import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Retorno do Supabase Auth (confirmação de e-mail e, futuramente, login com Google).
 * Troca o "code" da URL por uma sessão e manda o usuário para o app.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/resumo";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/resumo";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }

  return NextResponse.redirect(new URL("/login?erro=1", origin));
}
