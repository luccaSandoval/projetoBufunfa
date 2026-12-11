import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
  title: string;
  description?: string;
  /** Linha curta acima do título (ex.: saudação). */
  eyebrow?: string;
  actions?: ReactNode;
  /** "hero": título grande da tela inicial. */
  size?: "default" | "hero";
};

/** Cabeçalho das telas principais (Resumo, Lançamentos, Faturas…). */
export function PageHeader({ title, description, eyebrow, actions, size = "default" }: PageHeaderProps) {
  return (
    <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between md:mb-6">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-[15px] text-muted-foreground">{eyebrow}</p>}
        <h1
          className={cn(
            "font-bold tracking-tight",
            size === "hero" ? "text-[30px] leading-tight md:text-4xl" : "text-[28px] leading-tight",
          )}
        >
          {title}
        </h1>
        {description && <p className="mt-1.5 max-w-2xl text-[15px] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

type SubHeaderProps = {
  title: string;
  /** Linha pequena acima do título (ex.: nome do cartão). */
  overline?: ReactNode;
  /** Para onde o botão leva. */
  backHref: string;
  /** "close": X (formulários); "back": seta (telas internas). */
  kind?: "close" | "back";
  actions?: ReactNode;
};

/** Cabeçalho de tela interna ou formulário: voltar/fechar, título de 18 px e ação à direita. */
export function SubHeader({ title, overline, backHref, kind = "back", actions }: SubHeaderProps) {
  const Icon = kind === "close" ? X : ArrowLeft;
  return (
    <header className="-mx-1 mb-5 flex min-h-14 items-center gap-2 md:mb-6">
      <Link
        href={backHref}
        aria-label={kind === "close" ? "Fechar" : "Voltar"}
        className="flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-muted"
      >
        <Icon className="size-6" aria-hidden />
      </Link>
      <div className="min-w-0 flex-1">
        {overline && <div className="truncate text-[13px] text-muted-foreground">{overline}</div>}
        <h1 className="truncate text-lg font-semibold">{title}</h1>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </header>
  );
}

/**
 * Rodapé com o botão principal: fixo no celular (com área segura), normal no computador.
 * Quem usa reserva espaço no fim do formulário (a classe pb-28 no celular).
 */
export function StickyFooter({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 border-t bg-card px-4 pt-3 pb-[calc(1.75rem+env(safe-area-inset-bottom))] md:static md:z-auto md:mt-2 md:border-0 md:bg-transparent md:p-0",
        className,
      )}
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-2 md:max-w-none md:flex-row-reverse md:justify-start">{children}</div>
    </div>
  );
}
