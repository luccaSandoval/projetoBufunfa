import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "./env";

/** Rotas que exigem login. */
const PROTECTED_PREFIXES = ["/resumo", "/lancamentos", "/faturas", "/importar", "/cartoes", "/categorias", "/parcelas", "/assinaturas", "/nova-senha"];
/** Rotas só para quem NÃO está logado (a página inicial leva quem já entrou direto para o app). */
const GUEST_ONLY = ["/login", "/cadastro", "/esqueci-senha"];

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Renova a sessão do Supabase (cookies) a cada requisição e faz o
 * redirecionamento otimista entre área logada e telas de login.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, anonKey } = getSupabasePublicEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // Não coloque código entre createServerClient e getClaims: isso pode
  // causar logouts aleatórios difíceis de depurar.
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims);
  const { pathname, search } = request.nextUrl;

  if (!isLoggedIn && matches(pathname, PROTECTED_PREFIXES)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = `?next=${encodeURIComponent(pathname + search)}`;
    return redirectWithCookies(loginUrl, response);
  }

  if (isLoggedIn && (pathname === "/" || matches(pathname, GUEST_ONLY))) {
    const appUrl = request.nextUrl.clone();
    appUrl.pathname = "/resumo";
    appUrl.search = "";
    return redirectWithCookies(appUrl, response);
  }

  return response;
}

/** Redireciona preservando cookies de sessão que acabaram de ser renovados. */
function redirectWithCookies(target: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(target);
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}
