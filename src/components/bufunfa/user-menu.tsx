import { LogOut, UserRound } from "lucide-react";
import { logout } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";

type UserMenuProps = { name: string | null; email: string | null; compact?: boolean };

/** Identificação do usuário + botão Sair (Server Component, usa Server Action). */
export function UserMenu({ name, email, compact }: UserMenuProps) {
  if (compact) {
    return (
      <form action={logout}>
        <Button type="submit" variant="ghost" size="icon" aria-label="Sair">
          <LogOut aria-hidden />
        </Button>
      </form>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-lg border p-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <UserRound className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name ?? "Você"}</p>
        {email && <p className="truncate text-xs text-muted-foreground">{email}</p>}
      </div>
      <form action={logout}>
        <Button type="submit" variant="ghost" size="icon-sm" aria-label="Sair" title="Sair">
          <LogOut aria-hidden />
        </Button>
      </form>
    </div>
  );
}
