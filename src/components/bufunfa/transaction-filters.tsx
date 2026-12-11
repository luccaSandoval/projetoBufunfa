"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CalendarDays, CircleDot, Copy, Layers, Search, ShieldAlert, ShieldQuestion, SlidersHorizontal, Tag, Wallet, X } from "lucide-react";
import { categoryOptions } from "@/components/bufunfa/category-picker";
import { DateRangePicker, describe } from "@/components/bufunfa/date-range-picker";
import { Picker } from "@/components/bufunfa/picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { PAYMENT_METHODS } from "@/lib/payment-methods";
import { monthInputToISO } from "@/lib/dates";
import { buildHref, dateRangeFromParams, hasActiveFilters, type FilterParams } from "@/lib/filters";
import type { Card, Category } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  /** Página que recebe o formulário (GET), ex.: "/resumo". */
  action: string;
  sp: FilterParams;
  cards: Card[];
  categories: Category[];
  /** Esconde o filtro de cartão/forma (ex.: na tela de uma fatura). */
  hideSource?: boolean;
  /** Mostra a opção "Possíveis duplicados" na situação (só onde a página trata esse filtro). */
  allowDuplicates?: boolean;
  /**
   * Filtro de período com calendário (padrão: todas as datas). Sem isso, o mês da página
   * só é mantido.
   */
  dateFilter?: boolean;
};

const SITUATIONS: Record<string, string> = { verificar: "Não reconheço", contestado: "Contestados", duplicados: "Possíveis duplicados" };

/**
 * Busca grande + fileira de chips. "Filtros" (e cada chip) abre um painel com todos os filtros.
 * Formulário GET: os filtros ficam na URL e funcionam sem JavaScript.
 */
export function TransactionFilters({ action, sp, cards, categories, hideSource, allowDuplicates, dateFilter }: Props) {
  const [open, setOpen] = useState(false);
  // o painel fica dentro do <form> (e montado), para os campos irem junto no envio
  const portal = useRef<HTMLDivElement>(null);

  const selectedMonth = monthInputToISO(sp.mes ?? "") ?? undefined;
  const { fromDate, toDate } = dateRangeFromParams(sp);
  const active = hasActiveFilters(sp) || (dateFilter && Boolean(selectedMonth || fromDate || toDate));

  const pickedCategories = (sp.categoria ?? "").split(",").filter(Boolean);
  const categoryLabel =
    pickedCategories.length === 0
      ? "Categorias"
      : pickedCategories.length === 1
        ? pickedCategories[0] === "none"
          ? "Sem categoria"
          : (categories.find((c) => c.id === pickedCategories[0])?.name ?? "1 categoria")
        : `${pickedCategories.length} categorias`;
  const card = sp.origem?.startsWith("card:") ? cards.find((c) => `card:${c.id}` === sp.origem) : undefined;
  const method = !card && sp.origem ? PAYMENT_METHODS.find((p) => p.value === sp.origem) : undefined;
  const period = dateFilter ? describe(fromDate, toDate, selectedMonth) : null;
  const value = sp.min && sp.max ? `R$ ${sp.min} a ${sp.max}` : sp.min ? `A partir de R$ ${sp.min}` : sp.max ? `Até R$ ${sp.max}` : null;

  const count = [period, pickedCategories.length > 0, sp.origem, sp.situacao, value].filter(Boolean).length;
  const show = () => setOpen(true);

  return (
    <form action={action} className="mb-5 grid min-w-0 gap-3">
      {!dateFilter && sp.mes && <input type="hidden" name="mes" value={sp.mes} />}
      {sp.ordem && <input type="hidden" name="ordem" value={sp.ordem} />}

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input name="q" type="search" placeholder="Buscar pelo nome ou nota" defaultValue={sp.q} className="pl-12" aria-label="Buscar pelo nome" enterKeyHint="search" />
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
        <button
          type="button"
          onClick={show}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-semibold text-background"
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          Filtros{count > 0 && ` · ${count}`}
        </button>
        {dateFilter && <Chip icon={CalendarDays} label={period ?? "Período"} on={Boolean(period)} onClick={show} />}
        <Chip icon={Tag} label={categoryLabel} on={pickedCategories.length > 0} onClick={show} />
        {!hideSource && <Chip icon={Wallet} label={card?.name ?? method?.label ?? "Cartão ou forma"} on={Boolean(sp.origem)} onClick={show} />}
        <Chip icon={CircleDot} label={(sp.situacao && SITUATIONS[sp.situacao]) || "Situação"} on={Boolean(sp.situacao)} onClick={show} />
        <Chip label={value ?? "Valor"} on={Boolean(value)} onClick={show} />
        {active && (
          <Link
            href={buildHref(action, { mes: dateFilter ? undefined : sp.mes, ordem: sp.ordem })}
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary hover:bg-accent"
          >
            <X className="size-4" aria-hidden /> Limpar
          </Link>
        )}
      </div>

      <div ref={portal} />
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          portalProps={{ container: portal, keepMounted: true }}
          className="rounded-t-3xl px-4 pt-4 pb-[calc(1.75rem+env(safe-area-inset-bottom))] md:inset-x-0 md:mx-auto md:max-w-xl"
        >
          <span aria-hidden className="mx-auto -mt-1 block h-1.5 w-10 rounded-full bg-muted-foreground/25" />
          <SheetTitle className="text-lg font-semibold">Filtros</SheetTitle>
          <SheetDescription className="sr-only">Escolha período, categorias, cartão, situação e valor</SheetDescription>

          <div className="grid gap-4">
            {dateFilter && (
              <div className="grid gap-1.5">
                <Label>Período</Label>
                <DateRangePicker defaultFrom={fromDate} defaultTo={toDate} defaultMonth={selectedMonth} />
              </div>
            )}
            <div className="grid gap-1.5">
              <Label>Categorias</Label>
              {/* Filtros não criam categoria: só escolhem */}
              <Picker
                name="categoria"
                defaultValue={sp.categoria ?? ""}
                aria-label="Categoria"
                searchable
                multiple
                countLabel={(n) => `${n} categorias`}
                options={[
                  { value: "", label: "Todas as categorias", icon: Layers, muted: true },
                  { value: "none", label: "Sem categoria", icon: Tag },
                  ...categoryOptions(categories, null),
                ]}
              />
            </div>
            {!hideSource && (
              <div className="grid gap-1.5">
                <Label>Cartão ou forma de pagamento</Label>
                <Picker
                  name="origem"
                  defaultValue={sp.origem ?? ""}
                  aria-label="Cartão ou forma de pagamento"
                  options={[
                    { value: "", label: "Todos os cartões e formas", icon: Layers, muted: true },
                    ...cards.map((c) => ({ value: `card:${c.id}`, label: c.name, color: c.color, categoryIcon: "credit-card", group: "Cartões" })),
                    ...PAYMENT_METHODS.map((p) => ({ value: p.value, label: p.label, icon: p.icon, group: "Formas de pagamento" })),
                  ]}
                />
              </div>
            )}
            <div className="grid gap-1.5">
              <Label>Situação</Label>
              <Picker
                name="situacao"
                defaultValue={sp.situacao ?? ""}
                aria-label="Situação"
                options={[
                  { value: "", label: "Qualquer situação", icon: CircleDot, muted: true },
                  { value: "verificar", label: "Não reconheço", icon: ShieldQuestion },
                  { value: "contestado", label: "Contestados", icon: ShieldAlert },
                  ...(allowDuplicates ? [{ value: "duplicados", label: "Possíveis duplicados", icon: Copy }] : []),
                ]}
              />
            </div>
            <fieldset className="grid gap-1.5">
              <legend className="mb-1.5 text-sm font-medium">Valor</legend>
              <div className="grid grid-cols-2 gap-2">
                <Input name="min" inputMode="decimal" placeholder="R$ mínimo" defaultValue={sp.min} aria-label="Valor mínimo" />
                <Input name="max" inputMode="decimal" placeholder="R$ máximo" defaultValue={sp.max} aria-label="Valor máximo" />
              </div>
            </fieldset>
          </div>

          <div className="mt-2 grid gap-2">
            <Button type="submit" size="xl">
              Ver resultados
            </Button>
            {active && (
              <Link href={buildHref(action, { mes: dateFilter ? undefined : sp.mes, ordem: sp.ordem })} className={buttonVariants({ variant: "ghost", size: "lg" })}>
                Limpar filtros
              </Link>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </form>
  );
}

function Chip({ icon: Icon, label, on, onClick }: { icon?: typeof Tag; label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-11 max-w-60 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
        on ? "border-primary bg-accent text-accent-foreground" : "bg-card text-foreground hover:bg-muted",
      )}
    >
      {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
      <span className="truncate">{label}</span>
    </button>
  );
}
