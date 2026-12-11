import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type SectionProps = {
  title?: ReactNode;
  /** Link "Ver todas" no canto. */
  link?: { href: string; label: string };
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** Bloco padrão: card com borda, cantos de 20 px e título de 18 px. */
export function Section({ title, link, aside, className, children }: SectionProps) {
  return (
    <section className={cn("rounded-2xl border bg-card p-5", className)}>
      {(title || link || aside) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-lg font-semibold">{title}</h2>}
          {aside}
          {link && (
            <Link href={link.href} className="inline-flex min-h-11 shrink-0 items-center gap-0.5 text-sm font-semibold text-primary hover:underline">
              {link.label}
              <ChevronRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>
      )}
      {children}
    </section>
  );
}
