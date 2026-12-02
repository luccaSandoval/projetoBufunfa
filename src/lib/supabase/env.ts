/**
 * Variáveis públicas do Supabase. Referenciadas de forma literal
 * (process.env.NEXT_PUBLIC_...) para o Next.js conseguir embuti-las no client.
 */
export function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase não configurado: defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY (veja .env.example).",
    );
  }

  return { url, anonKey };
}
