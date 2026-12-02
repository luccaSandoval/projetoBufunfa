import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { addMonths, formatMonthBR } from "@/lib/dates";

type Props = {
  /** Mês atual ("YYYY-MM-01") ou undefined quando mostra todos os meses. */
  month?: string;
  /** Gera o link para um mês ("YYYY-MM"), "todos" ou undefined (mês atual). */
  hrefFor: (mes: string | undefined) => string;
  /** Mostra o atalho "ver todos os meses". */
  allowAll?: boolean;
  subtitle?: React.ReactNode;
};

export function MonthNav({ month, hrefFor, allowAll, subtitle }: Props) {
  return (
    <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border p-1.5">
      {month ? (
        <>
          <Link href={hrefFor(addMonths(month, -1).slice(0, 7))} className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Mês anterior">
            <ChevronLeft aria-hidden />
          </Link>
          <div className="text-center">
            <p className="text-sm font-semibold first-letter:uppercase">{formatMonthBR(month)}</p>
            {subtitle}
            {allowAll && (
              <Link href={hrefFor("todos")} className="block text-xs text-muted-foreground hover:underline">
                ver todos os meses
              </Link>
            )}
          </div>
          <Link href={hrefFor(addMonths(month, 1).slice(0, 7))} className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Próximo mês">
            <ChevronRight aria-hidden />
          </Link>
        </>
      ) : (
        <div className="flex w-full items-center justify-between px-2 py-1.5">
          <p className="text-sm font-semibold">Todos os meses</p>
          <Link href={hrefFor(undefined)} className="text-xs text-primary hover:underline">
            voltar para o mês atual
          </Link>
        </div>
      )}
    </div>
  );
}
