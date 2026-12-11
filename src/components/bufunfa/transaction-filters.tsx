"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CircleDot, Copy, Layers, Search, ShieldAlert, ShieldQuestion, SlidersHorizontal, Tag, X } from "lucide-react";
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
  /**
   * O que vai na linha ao lado do botão "Filtros" (ex.: o mês, no Resumo). Com isso, a busca
   * vai para dentro do painel; sem isso, a própria busca ocupa a linha.
   */
  leading?: React.ReactNode;
};

const SITUATIONS: Record<string, string> = { verificar: "Não reconheço", contestado: "Contestados", duplicados: "Possíveis duplicados" };

/**
 * Uma linha (busca ou `leading` + botão "Filtros") e, embaixo, os filtros ativos como etiquetas
 * removíveis. O botão abre um painel com todos os filtros.
 * Formulário GET: os filtros ficam na URL e funcionam sem JavaScript.
 */
export function TransactionFilters({ action, sp, cards, categories, hideSource, allowDuplicates, dateFilter, leading }: Props) {
  const [open, setOpen] = useState(false);
  // o painel fica dentro do <form> (e montado), para os campos irem junto no envio
  const portal = useRef<HTMLDivElement>(null);
  // ao abrir o painel, o foco vai para o título (e não para a busca, que abriria o teclado no celular)
  const title = useRef<HTMLHeadingElement>(null);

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

  // busca no painel só quando a linha já tem outra coisa (o mês, no Resumo)
  const searchInSheet = Boolean(leading);
  const count = [searchInSheet && sp.q, period, pickedCategories.length > 0, sp.origem, sp.situacao, value].filter(Boolean).length;
  const show = () => setOpen(true);
  const clearHref = buildHref(action, { mes: dateFilter ? undefined : sp.mes, ordem: sp.ordem });

  const searchField = (
    <div className="relative">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input name="q" type="search" placeholder="Buscar pelo nome ou nota" defaultValue={sp.q} className="pl-12" aria-label="Buscar pelo nome" enterKeyHint="search" />
    </div>
  );

  // etiquetas dos filtros ativos: cada uma tira só o seu filtro
  const activeTags = [
        period && { key: "periodo", label: period, href: buildHref(action, sp, { mes: undefined, de: undefined, ate: undefined }) },
        searchInSheet && sp.q && { key: "q", label: `“${sp.q}”`, href: buildHref(action, sp, { q: undefined }) },
        pickedCategories.length > 0 && { key: "categoria", label: categoryLabel, href: buildHref(action, sp, { categoria: undefined }) },
        sp.origem && { key: "origem", label: card?.name ?? method?.label ?? "Cartão ou forma", href: buildHref(action, sp, { origem: undefined }) },
        sp.situacao && { key: "situacao", label: SITUATIONS[sp.situacao] ?? "Situação", href: buildHref(action, sp, { situacao: undefined }) },
        value && { key: "valor", label: value, href: buildHref(action, sp, { min: undefined, max: undefined }) },
  ].filter((t): t is { key: string; label: string; href: string } => Boolean(t));

  return (
    <form action={action} className="mb-4 grid min-w-0 gap-2.5">
      {!dateFilter && sp.mes && <input type="hidden" name="mes" value={sp.mes} />}
      {sp.ordem && <input type="hidden" name="ordem" value={sp.ordem} />}

      <div className="flex items-center gap-2">
        <div className={cn("min-w-0 flex-1", searchInSheet && "md:max-w-xs")}>{searchInSheet ? leading : searchField}</div>
        <button
          type="button"
          onClick={show}
          className={cn(
            "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
            count > 0 ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-muted",
          )}
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          {/* com filtro ativo, no celular fica só o ícone e o número (o mês não é cortado) */}
          <span className={cn(count > 0 && "max-sm:sr-only")}>Filtros</span>
          {count > 0 && (
            <span className="valor -mr-1 rounded-full bg-background/20 px-1.5 text-xs">
              {count}
              <span className="sr-only"> ativos</span>
            </span>
          )}
        </button>
      </div>
      {activeTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {activeTags.map((t) => (
            <Link
              key={t.key}
              href={t.href}
              className="inline-flex h-8 max-w-60 items-center gap-1 rounded-full border border-primary bg-accent pr-2 pl-3 text-[13px] font-medium text-accent-foreground hover:brightness-95"
              aria-label={`Tirar o filtro ${t.label}`}
            >
              <span className="truncate">{t.label}</span>
              <X className="size-3.5 shrink-0" aria-hidden />
            </Link>
          ))}
          {activeTags.length > 1 && (
            <Link href={clearHref} className="inline-flex h-8 items-center px-2 text-[13px] font-semibold text-primary hover:underline">
              Limpar tudo
            </Link>
          )}
        </div>
      )}

      <div ref={portal} />
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          portalProps={{ container: portal, keepMounted: true }}
          initialFocus={title}
          className="rounded-t-3xl px-4 pt-4 pb-[calc(1.75rem+env(safe-area-inset-bottom))] md:inset-x-0 md:mx-auto md:max-w-xl"
        >
          <span aria-hidden className="mx-auto -mt-1 block h-1.5 w-10 rounded-full bg-muted-foreground/25" />
          <SheetTitle ref={title} tabIndex={-1} className="text-lg font-semibold outline-none">Filtros</SheetTitle>
          <SheetDescription className="sr-only">Escolha período, categorias, cartão, situação e valor</SheetDescription>

          <div className="grid gap-4">
            {searchInSheet && (
              <div className="grid gap-1.5">
                <Label>Buscar</Label>
                {searchField}
              </div>
            )}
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
              <Link href={clearHref} className={buttonVariants({ variant: "ghost", size: "lg" })}>
                Limpar filtros
              </Link>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </form>
  );
}
