"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MONTHS, monthOf, todayISO } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Props = {
  id?: string;
  /** Nome do campo no formulário (vai num input escondido, como o antigo type="month"). */
  name?: string;
  /** "YYYY-MM" ou "" (vazio). */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
};

/**
 * Seletor de mês em português (o input type="month" do navegador aparece em inglês
 * em muitos aparelhos). Mostra "Janeiro de 2027" e abre uma grade com os 12 meses.
 */
export function MonthField({ id, name, value, onChange, disabled, placeholder = "Escolha o mês", className }: Props) {
  const current = /^\d{4}-\d{2}$/.test(value) ? value : "";
  const fallbackYear = Number(monthOf(todayISO()).slice(0, 4));
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(current ? Number(current.slice(0, 4)) : fallbackYear);

  const label = current ? `${MONTHS[Number(current.slice(5, 7)) - 1]} de ${current.slice(0, 4)}` : placeholder;

  return (
    <>
      {name && <input type="hidden" name={name} value={current} disabled={disabled} />}
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          // ao abrir, a grade começa no ano do mês escolhido
          if (next) setYear(current ? Number(current.slice(0, 4)) : fallbackYear);
          setOpen(next);
        }}
      >
        <Popover.Trigger
          id={id}
          disabled={disabled}
          className={cn(
            "flex h-13 w-full min-w-0 items-center gap-3 rounded-lg border border-input bg-card px-3.5 text-left text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-popup-open:border-ring dark:bg-input/20",
            className,
          )}
        >
          <span className={cn("min-w-0 flex-1 truncate first-letter:uppercase", !current && "text-muted-foreground")}>{label}</span>
          <CalendarDays className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="start" sideOffset={6} className="isolate z-50 outline-none">
            <Popover.Popup className="w-[min(20rem,calc(100vw-2rem))] origin-(--transform-origin) rounded-2xl bg-popover p-3 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 dark:shadow-none">
              <div className="mb-2 flex items-center justify-between">
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => setYear((y) => y - 1)} aria-label="Ano anterior">
                  <ChevronLeft aria-hidden />
                </Button>
                <span className="valor text-[15px] font-semibold">{year}</span>
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => setYear((y) => y + 1)} aria-label="Próximo ano">
                  <ChevronRight aria-hidden />
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {MONTHS.map((m, i) => {
                  const v = `${year}-${String(i + 1).padStart(2, "0")}`;
                  const selected = v === current;
                  return (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={selected}
                      aria-label={`${m} de ${year}`}
                      onClick={() => {
                        onChange(v);
                        setOpen(false);
                      }}
                      className={cn(
                        "min-h-11 rounded-xl text-sm font-medium capitalize transition-colors hover:bg-muted",
                        selected && "bg-primary text-primary-foreground hover:bg-primary",
                      )}
                    >
                      {m.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
