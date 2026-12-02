"use client";

import Link from "next/link";
import { CircleDot, Copy, Layers, Search, ShieldAlert, ShieldQuestion, Tag } from "lucide-react";
import { categoryOptions } from "@/components/bufunfa/category-picker";
import { DateRangePicker } from "@/components/bufunfa/date-range-picker";
import { Picker } from "@/components/bufunfa/picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PAYMENT_METHODS } from "@/lib/payment-methods";
import { monthInputToISO } from "@/lib/dates";
import { buildHref, dateRangeFromParams, hasActiveFilters, type FilterParams } from "@/lib/filters";
import type { Card, Category } from "@/lib/types";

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

/**
 * Busca por nome, faixa de valor, categoria e cartão/forma de pagamento.
 * Formulário GET: os filtros ficam na URL e funcionam sem JavaScript.
 */
export function TransactionFilters({ action, sp, cards, categories, hideSource, allowDuplicates, dateFilter }: Props) {
  const selectedMonth = monthInputToISO(sp.mes ?? "") ?? undefined;
  const { fromDate, toDate } = dateRangeFromParams(sp);
  const active = hasActiveFilters(sp) || (dateFilter && Boolean(selectedMonth || fromDate || toDate));
  return (
    <form action={action} className="mb-4 grid gap-2 rounded-xl border p-3 sm:grid-cols-2 lg:grid-cols-4">
      {!dateFilter && sp.mes && <input type="hidden" name="mes" value={sp.mes} />}
      {sp.ordem && <input type="hidden" name="ordem" value={sp.ordem} />}
      <div className="relative sm:col-span-2">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input name="q" placeholder="Buscar pelo nome ou nota" defaultValue={sp.q} className="h-10 pl-8" aria-label="Buscar pelo nome" />
      </div>
      {dateFilter && <DateRangePicker defaultFrom={fromDate} defaultTo={toDate} defaultMonth={selectedMonth} />}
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
      {!hideSource && (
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
      )}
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
      <div className="grid grid-cols-2 gap-2">
        <Input name="min" inputMode="decimal" placeholder="R$ mín." defaultValue={sp.min} className="h-10" aria-label="Valor mínimo" />
        <Input name="max" inputMode="decimal" placeholder="R$ máx." defaultValue={sp.max} className="h-10" aria-label="Valor máximo" />
      </div>
      <div className="flex gap-2">
        <Button type="submit" className="h-10 flex-1">
          Filtrar
        </Button>
        {active && (
          <Link href={buildHref(action, { mes: dateFilter ? undefined : sp.mes, ordem: sp.ordem })} className={buttonVariants({ variant: "ghost", className: "h-10" })}>
            Limpar
          </Link>
        )}
      </div>
    </form>
  );
}
