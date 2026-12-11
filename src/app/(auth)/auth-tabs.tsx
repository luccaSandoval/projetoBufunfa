"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Abas segmentadas Entrar / Criar conta (cada uma é a sua página). */
export function AuthTabs() {
  const pathname = usePathname();
  const tabs = [
    { href: "/login", label: "Entrar" },
    { href: "/cadastro", label: "Criar conta" },
  ];
  // em "Esqueci minha senha" e "Nova senha" as abas não aparecem
  if (!tabs.some((t) => t.href === pathname)) return null;
  return (
    <nav aria-label="Entrar ou criar conta" className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
      {tabs.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center justify-center rounded-lg text-[15px] font-semibold text-muted-foreground transition-colors",
              active && "bg-card text-foreground shadow-sm dark:shadow-none",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
