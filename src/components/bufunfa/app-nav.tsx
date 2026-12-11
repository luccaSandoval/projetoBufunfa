"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock, ChartPie, ChevronRight, CreditCard, LayoutGrid, List, LogOut, Pencil, Plus, ReceiptText, Repeat, Sparkles, Tag, Upload,
  type LucideIcon,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { logout } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { ThemeToggleRow } from "./theme-toggle";
import { UserAvatar } from "./user-avatar";
import { NAV_ITEMS, isActive, isFormRoute } from "./nav-items";

type User = { name: string | null; email: string | null };

/** Menu lateral (computador). */
export function SidebarNav() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1" aria-label="Menu principal">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors",
              active
                ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                : "font-medium text-sidebar-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Cabeçalho do celular: logo e avatar (abre o menu Mais). Some nas telas de formulário. */
export function MobileHeader({ user }: { user: User }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  if (isFormRoute(pathname)) return null;
  return (
    <header className="flex h-16 items-center justify-between px-4 md:hidden">
      <Logo />
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Abrir menu da conta"
        className="flex size-11 items-center justify-center rounded-full"
      >
        <UserAvatar name={user.name} email={user.email} />
      </button>
      <MoreSheet open={open} onOpenChange={setOpen} user={user} />
    </header>
  );
}

/** Barra inferior (celular): Resumo · Lançamentos · + · Faturas · Mais. */
export function BottomNav({ user }: { user: User }) {
  const pathname = usePathname();
  const [addOpen, setAddOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  if (isFormRoute(pathname)) return null;

  const moreActive = ["/parcelas", "/assinaturas", "/cartoes", "/categorias", "/importar"].some((h) => isActive(pathname, h));

  return (
    <nav
      aria-label="Menu principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-nav pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid h-[72px] max-w-md grid-cols-5 items-center px-1">
        <li>
          <NavTab href="/resumo" label="Resumo" icon={ChartPie} active={isActive(pathname, "/resumo")} />
        </li>
        <li>
          <NavTab href="/lancamentos" label="Lançamentos" icon={List} active={isActive(pathname, "/lancamentos")} />
        </li>
        <li className="flex justify-center">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            aria-label="Adicionar"
            className="flex size-14 items-center justify-center rounded-[18px] bg-primary text-primary-foreground shadow-md shadow-primary/25 transition-transform active:scale-95 dark:shadow-none"
          >
            <Plus className="size-7" aria-hidden />
          </button>
        </li>
        <li>
          <NavTab href="/faturas" label="Faturas" icon={ReceiptText} active={isActive(pathname, "/faturas")} />
        </li>
        <li>
          <button type="button" onClick={() => setMoreOpen(true)} className="w-full" aria-haspopup="dialog">
            <TabFace label="Mais" icon={LayoutGrid} active={moreActive} />
          </button>
        </li>
      </ul>

      <AddSheet open={addOpen} onOpenChange={setAddOpen} />
      <MoreSheet open={moreOpen} onOpenChange={setMoreOpen} user={user} />
    </nav>
  );
}

function NavTab({ href, label, icon, active }: { href: string; label: string; icon: LucideIcon; active: boolean }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className="block">
      <TabFace label={label} icon={icon} active={active} />
    </Link>
  );
}

function TabFace({ label, icon: Icon, active }: { label: string; icon: LucideIcon; active: boolean }) {
  return (
    <span className={cn("flex flex-col items-center gap-1 py-1 text-xs font-semibold", active ? "text-nav-active" : "text-muted-foreground")}>
      <span className={cn("flex h-[30px] w-[52px] items-center justify-center rounded-full transition-colors", active && "bg-nav-active-surface")}>
        <Icon className="size-[22px]" aria-hidden />
      </span>
      {label}
    </span>
  );
}

type SheetProps = { open: boolean; onOpenChange: (open: boolean) => void };

/** "+": escolher entre lançar à mão ou importar. */
function AddSheet({ open, onOpenChange }: SheetProps) {
  const close = () => onOpenChange(false);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-3xl px-4 pt-3 pb-[calc(1.75rem+env(safe-area-inset-bottom))]">
        <SheetGrip />
        <SheetTitle className="px-1 text-lg font-semibold">O que vai ser?</SheetTitle>
        <SheetDescription className="sr-only">Lançar um gasto à mão ou importar uma fatura</SheetDescription>
        <div className="grid gap-3">
          <BigOption href="/lancamentos/novo" icon={Pencil} title="Lançar gasto" text="À vista ou parcelado, em qualquer forma de pagamento" onClick={close} />
          <BigOption href="/importar" icon={Upload} title="Importar fatura ou extrato" text="PDF (até com senha), CSV ou OFX" onClick={close} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function BigOption({ href, icon: Icon, title, text, onClick }: { href: string; icon: LucideIcon; title: string; text: string; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} className="flex items-center gap-4 rounded-2xl border bg-card p-4 transition-colors hover:bg-muted">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
        <Icon className="size-6" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold">{title}</span>
        <span className="block text-[13px] text-muted-foreground">{text}</span>
      </span>
      <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
    </Link>
  );
}

/** "Mais": conta, outras telas, modo escuro e sair. */
function MoreSheet({ open, onOpenChange, user }: SheetProps & { user: User }) {
  const close = () => onOpenChange(false);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-3xl px-3 pt-3 pb-[calc(1.75rem+env(safe-area-inset-bottom))]">
        <SheetGrip />
        <SheetTitle className="sr-only">Mais opções</SheetTitle>
        <SheetDescription className="sr-only">Conta, parcelas futuras, assinaturas, cartões, categorias, regras, modo escuro e sair</SheetDescription>
        <div className="flex items-center gap-3 px-3 pb-2">
          <UserAvatar name={user.name} email={user.email} className="size-12 text-base" />
          <div className="min-w-0">
            <p className="truncate text-base font-semibold">{user.name ?? "Você"}</p>
            {user.email && <p className="truncate text-[13px] text-muted-foreground">{user.email}</p>}
          </div>
        </div>
        <div className="grid gap-0.5 border-t pt-2">
          <MoreLink href="/parcelas" icon={CalendarClock} label="Parcelas futuras" onClick={close} />
          <MoreLink href="/assinaturas" icon={Repeat} label="Assinaturas" onClick={close} />
          <MoreLink href="/cartoes" icon={CreditCard} label="Cartões" onClick={close} />
          <MoreLink href="/categorias" icon={Tag} label="Categorias" onClick={close} />
          <MoreLink href="/categorias/regras" icon={Sparkles} label="Minhas regras" onClick={close} />
          <MoreLink href="/importar" icon={Upload} label="Importar" onClick={close} />
          <ThemeToggleRow />
          <form action={logout}>
            <button type="submit" className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-destructive hover:bg-destructive/10">
              <LogOut className="size-5" aria-hidden />
              Sair
            </button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function MoreLink({ href, icon: Icon, label, onClick }: { href: string; icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-medium hover:bg-muted">
      <Icon className="size-5 text-muted-foreground" aria-hidden />
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
    </Link>
  );
}

function SheetGrip() {
  return <span aria-hidden className="mx-auto mb-1 block h-1.5 w-10 rounded-full bg-muted-foreground/25" />;
}
