import Link from "next/link";
import { CircleCheck, Clock, TriangleAlert, Upload } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Bill, MonthBills } from "@/lib/bills";
import { addMonths, formatMonthBR } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Link do Importar já com o cartão e o mês da fatura escolhidos. */
export function importHref(bill: Bill) {
  return `/importar?cartao=${bill.card.id}&mes=${bill.month.slice(0, 7)}`;
}

/** "vence hoje", "vence em 3 dias", "venceu há 2 dias" */
export function dueLabel(bill: Bill) {
  const d = bill.daysToDue;
  if (d === 0) return "vence hoje";
  if (d === 1) return "vence amanhã";
  if (d > 1) return `vence em ${d} dias`;
  return d === -1 ? "venceu ontem" : `venceu há ${-d} dias`;
}

const monthName = (month: string) => formatMonthBR(month).split(" ")[0];

/** "A pagar este mês": soma das faturas de todos os cartões que vencem no mês. */
export function BillsSummary({ data }: { data: MonthBills }) {
  const { bills, totalCents, month, nextMonthCents } = data;
  if (bills.length === 0) return null;
  const pending = bills.some((b) => b.status !== "importada");

  return (
    <section className="rounded-2xl border bg-card">
      <div className="p-5 pb-4">
        <p className="text-sm font-medium text-muted-foreground first-letter:uppercase">A pagar em {monthName(month)}</p>
        <p className="valor mt-1 text-[34px] leading-none font-bold tracking-tight">{formatBRL(totalCents)}</p>
        <p className="mt-2 text-[13px] text-muted-foreground">
          {bills.length} {bills.length === 1 ? "fatura" : "faturas"}
          {pending ? " · o total ainda pode mudar" : " · todas conferidas"}
        </p>
      </div>

      <ul className="divide-y border-t">
        {bills.map((bill) => (
          <li key={bill.card.id}>
            <Link href={`/faturas/${bill.card.id}?mes=${bill.month.slice(0, 7)}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/60">
              <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: bill.card.color }} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{bill.card.name}</span>
                <span className={cn("block truncate text-[13px]", bill.daysToDue >= 0 && bill.daysToDue <= 3 ? "font-medium text-foreground" : "text-muted-foreground")}>
                  dia {Number(bill.due.slice(8, 10))} · {dueLabel(bill)}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="valor block text-[15px] font-semibold">{formatBRL(bill.amountCents)}</span>
                <BillStatusLine bill={bill} />
              </span>
            </Link>
            {bill.status === "falta_importar" && bill.daysToDue >= 0 && (
              <div className="-mt-1 px-5 pb-3 pl-11">
                <Link href={importHref(bill)} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  <Upload aria-hidden /> Importar fatura
                </Link>
              </div>
            )}
          </li>
        ))}
      </ul>

      {nextMonthCents > 0 && (
        <p className="border-t px-5 py-3 text-[13px] text-muted-foreground">
          Em {monthName(addMonths(month, 1))}, já são <strong className="valor text-foreground">{formatBRL(nextMonthCents)}</strong> entre parcelas e faturas abertas.
        </p>
      )}
    </section>
  );
}

function BillStatusLine({ bill }: { bill: Bill }) {
  if (bill.status === "aberta") {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Clock className="size-3.5" aria-hidden /> aberta, fecha dia {Number(bill.closing.slice(8, 10))}
      </span>
    );
  }
  if (bill.status === "falta_importar") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-warning-foreground dark:text-warning">
        <TriangleAlert className="size-3.5" aria-hidden /> falta importar
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
      <CircleCheck className="size-3.5" aria-hidden /> {bill.informedCents !== null ? "valor da fatura" : "importada"}
    </span>
  );
}
