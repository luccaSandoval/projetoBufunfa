"use client";

import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import { ChevronDown, LogOut, Sparkles } from "lucide-react";
import { logout } from "@/lib/auth/actions";
import { ThemeToggleRow } from "./theme-toggle";
import { UserAvatar } from "./user-avatar";

type UserMenuProps = { name: string | null; email: string | null };

/** Menu do usuário no rodapé do menu lateral: modo escuro, regras e sair. */
export function UserMenu({ name, email }: UserMenuProps) {
  return (
    <Popover.Root>
      <Popover.Trigger className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-muted">
        <UserAvatar name={name} email={email} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{name ?? "Você"}</span>
          {email && <span className="block truncate text-xs text-muted-foreground">{email}</span>}
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="sr-only">Abrir menu da conta</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={8} className="isolate z-50 outline-none">
          <Popover.Popup className="w-60 origin-(--transform-origin) rounded-2xl bg-popover p-1.5 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 dark:shadow-none">
            <Link href="/categorias/regras" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium hover:bg-muted">
              <Sparkles className="size-5 text-muted-foreground" aria-hidden />
              Minhas regras
            </Link>
            <ThemeToggleRow className="min-h-11 text-sm" />
            <form action={logout}>
              <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-destructive hover:bg-destructive/10">
                <LogOut className="size-5" aria-hidden />
                Sair
              </button>
            </form>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
