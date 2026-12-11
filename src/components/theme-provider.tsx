"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/** Modo claro/escuro: classe .dark no <html>, seguindo o sistema até o usuário escolher. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}
