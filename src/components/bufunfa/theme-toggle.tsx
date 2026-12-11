"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Moon } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const noop = () => () => {};

/** No servidor o tema ainda não é conhecido: evita mostrar o estado errado antes de hidratar. */
function useMounted() {
  return useSyncExternalStore(noop, () => true, () => false);
}

/** Linha "Modo escuro" com Switch (menu Mais e menu do usuário). */
export function ThemeToggleRow({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useMounted();
  const dark = mounted && resolvedTheme === "dark";

  return (
    <label className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px] font-medium", className)}>
      <Moon className="size-5 text-muted-foreground" aria-hidden />
      <span className="flex-1">Modo escuro</span>
      <Switch checked={dark} disabled={!mounted} onCheckedChange={(on) => setTheme(on ? "dark" : "light")} />
    </label>
  );
}
