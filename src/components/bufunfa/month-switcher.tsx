"use client";

import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type MonthOption = { label: string; href: string; current: boolean; year: string };

type Props = {
  /** Nome do mês mostrado na pílula, ex.: "Dezembro 2026". */
  label: string;
  prevHref: string;
  nextHref: string;
  /** Meses para pular direto, do mais recente para o mais antigo. */
  options: MonthOption[];
};

/** Pílula compacta do mês: setas para os lados e, ao tocar no nome, a lista de meses. */
export function MonthSwitcher({ label, prevHref, nextHref, options }: Props) {
  const years = [...new Set(options.map((o) => o.year))];

  return (
    <div className="flex h-11 min-w-0 items-center rounded-full border bg-card">
      <Link href={prevHref} className={buttonVariants({ variant: "ghost", size: "icon", className: "shrink-0 rounded-full" })} aria-label="Mês anterior">
        <ChevronLeft aria-hidden />
      </Link>
      <Popover.Root>
        <Popover.Trigger className="flex h-full min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-1 text-[15px] font-semibold outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-muted">
          <span className="truncate first-letter:uppercase">{label}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="sr-only">Escolher outro mês</span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="center" sideOffset={8} className="isolate z-50 outline-none">
            <Popover.Popup className="max-h-[min(60dvh,26rem)] w-64 origin-(--transform-origin) overflow-y-auto rounded-2xl bg-popover p-1.5 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 dark:shadow-none">
              {years.map((year) => (
                <div key={year}>
                  <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted-foreground">{year}</p>
                  {options
                    .filter((o) => o.year === year)
                    .map((o) => (
                      <Link
                        key={o.href}
                        href={o.href}
                        aria-current={o.current ? "page" : undefined}
                        className={cn(
                          "flex min-h-11 items-center justify-between rounded-xl px-3 text-sm font-medium first-letter:uppercase hover:bg-muted",
                          o.current && "bg-accent text-accent-foreground",
                        )}
                      >
                        <span className="first-letter:uppercase">{o.label}</span>
                        {o.current && <Check className="size-4" aria-hidden />}
                      </Link>
                    ))}
                </div>
              ))}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <Link href={nextHref} className={buttonVariants({ variant: "ghost", size: "icon", className: "shrink-0 rounded-full" })} aria-label="Próximo mês">
        <ChevronRight aria-hidden />
      </Link>
    </div>
  );
}
