"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { addMonths, daysInMonth, formatDateBR, formatMonthBR, monthOf, todayISO } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Props = {
  /** Início e fim do período ("YYYY-MM-DD"), pela data da compra. */
  defaultFrom?: string;
  defaultTo?: string;
  /** Mês de referência ("YYYY-MM-01") vindo de links como "Ver lançamentos de outubro". */
  defaultMonth?: string;
  "aria-label"?: string;
};

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

const pad = (n: number) => String(n).padStart(2, "0");
const dayISO = (month: string, day: number) => `${month.slice(0, 8)}${pad(day)}`;
const lastDay = (month: string) => dayISO(month, daysInMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7))));
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function minusDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

/** Texto do período escolhido (ou null quando são todas as datas). */
export function describe(from?: string, to?: string, month?: string): string | null {
  if (from && to) {
    if (from === to) return formatDateBR(from);
    // mês inteiro: "Outubro de 2026"
    if (from.endsWith("-01") && to === lastDay(monthOf(from))) return capitalize(formatMonthBR(monthOf(from)));
    return `${formatDateBR(from)} – ${formatDateBR(to)}`;
  }
  if (from) return `A partir de ${formatDateBR(from)}`;
  if (to) return `Até ${formatDateBR(to)}`;
  if (month) return `Fatura de ${formatMonthBR(month)}`;
  return null;
}

/**
 * Filtro de período com calendário, no mesmo visual das listas suspensas (Picker).
 * Vai no formulário de filtros como campos escondidos "de" e "ate" (e "mes", vindo de links).
 */
export function DateRangePicker({ defaultFrom, defaultTo, defaultMonth, "aria-label": ariaLabel = "Período" }: Props) {
  const today = todayISO();
  const [from, setFrom] = useState(defaultFrom ?? "");
  const [to, setTo] = useState(defaultTo ?? "");
  const [month, setMonth] = useState(defaultFrom || defaultTo ? "" : (defaultMonth ?? ""));
  const [open, setOpen] = useState(false);
  // mês que o calendário mostra
  const [view, setView] = useState(monthOf(defaultFrom || defaultTo || defaultMonth || today));
  // primeiro clique escolhe o início; o segundo, o fim
  const [picking, setPicking] = useState<"start" | "end">("start");

  const label = describe(from, to, month);

  function apply(nextFrom: string, nextTo: string, close = true) {
    setFrom(nextFrom);
    setTo(nextTo);
    setMonth("");
    setPicking("start");
    if (nextFrom) setView(monthOf(nextFrom));
    if (close) setOpen(false);
  }

  function pickDay(iso: string) {
    if (picking === "start" || !from) {
      setFrom(iso);
      setTo("");
      setMonth("");
      setPicking("end");
      return;
    }
    // fim antes do início: inverte
    if (iso < from) apply(iso, from);
    else apply(from, iso);
  }

  const thisMonth = monthOf(today);
  const shortcuts = [
    { label: "Este mês", from: thisMonth, to: lastDay(thisMonth) },
    { label: "Mês passado", from: addMonths(thisMonth, -1), to: lastDay(addMonths(thisMonth, -1)) },
    { label: "Últimos 30 dias", from: minusDays(today, 29), to: today },
    { label: "Este ano", from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` },
  ];

  const year = Number(view.slice(0, 4));
  const monthNumber = Number(view.slice(5, 7));
  const firstWeekday = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const cells: (string | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth(year, monthNumber) }, (_, i) => dayISO(view, i + 1)),
  ];

  return (
    <>
      <input type="hidden" name="de" value={from} />
      <input type="hidden" name="ate" value={to} />
      <input type="hidden" name="mes" value={month ? month.slice(0, 7) : ""} />
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          // fechou com só o início escolhido: vira "a partir de"
          if (!next) setPicking("start");
        }}
      >
        <Popover.Trigger
          aria-label={`${ariaLabel}: ${label ?? "Todas as datas"}`}
          className="inline-flex h-13 w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-input bg-card pl-3.5 pr-3 text-left text-base outline-none transition-[color,background-color,box-shadow] hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:ring-3 data-popup-open:ring-ring/30 dark:bg-input/20"
        >
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground [&_svg]:size-3">
            <CalendarDays aria-hidden />
          </span>
          <span className={cn("min-w-0 flex-1 truncate", !label && "text-muted-foreground")}>{label ?? "Todas as datas"}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="start" sideOffset={6} collisionPadding={12} className="isolate z-50 outline-none">
            <Popover.Popup
              aria-label={ariaLabel}
              className="w-[min(20rem,calc(100vw-24px))] origin-(--transform-origin) overflow-hidden rounded-2xl bg-popover p-3 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
            >
              {/* Atalhos */}
              <div className="mb-3 flex flex-wrap gap-1.5">
                {shortcuts.map((s) => {
                  const active = from === s.from && to === s.to;
                  return (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => apply(s.from, s.to)}
                      className={cn(
                        "min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors hover:bg-muted",
                        active && "border-primary bg-accent text-accent-foreground hover:bg-accent",
                      )}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>

              {/* Mês do calendário */}
              <div className="mb-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setView(addMonths(view, -1))}
                  className="flex size-11 items-center justify-center rounded-full hover:bg-muted"
                  aria-label="Mês anterior"
                >
                  <ChevronLeft className="size-4" aria-hidden />
                </button>
                <p className="text-sm font-semibold first-letter:uppercase" aria-live="polite">
                  {formatMonthBR(view)}
                </p>
                <button
                  type="button"
                  onClick={() => setView(addMonths(view, 1))}
                  className="flex size-11 items-center justify-center rounded-full hover:bg-muted"
                  aria-label="Próximo mês"
                >
                  <ChevronRight className="size-4" aria-hidden />
                </button>
              </div>

              <div className="grid grid-cols-7 text-center" role="grid">
                {WEEKDAYS.map((d, i) => (
                  <span key={i} className="py-1 text-xs font-medium text-muted-foreground" aria-hidden>
                    {d}
                  </span>
                ))}
                {cells.map((iso, i) => {
                  if (!iso) return <span key={`v${i}`} />;
                  const end = to || (picking === "end" ? from : "");
                  const isStart = iso === from;
                  const isEnd = iso === end;
                  const inside = Boolean(from && end && iso > from && iso < end);
                  return (
                    <div
                      key={iso}
                      className={cn(
                        "py-0.5",
                        inside && "bg-primary/10",
                        isStart && end && end !== from && "rounded-l-full bg-primary/10",
                        isEnd && from && end !== from && "rounded-r-full bg-primary/10",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => pickDay(iso)}
                        aria-label={formatDateBR(iso)}
                        aria-pressed={isStart || isEnd || inside}
                        className={cn(
                          "mx-auto flex size-10 items-center justify-center rounded-full text-sm tabular-nums transition-colors hover:bg-muted",
                          iso === today && "font-semibold text-primary",
                          (isStart || isEnd) && "bg-primary font-semibold text-primary-foreground hover:bg-primary/90",
                        )}
                      >
                        {Number(iso.slice(8))}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3">
                <p className="text-xs text-muted-foreground">{picking === "end" ? "Agora escolha o último dia" : "Escolha o primeiro e o último dia"}</p>
                {(from || to || month) && (
                  <button type="button" onClick={() => apply("", "")} className="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10">
                    Todas as datas
                  </button>
                )}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
