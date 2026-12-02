import Link from "next/link";
import { Search } from "lucide-react";
import { NativeSelect } from "@/components/bufunfa/native-select";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PAYMENT_METHODS } from "@/lib/payment-methods";
import { buildHref, hasActiveFilters, type FilterParams } from "@/lib/filters";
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
};

/**
 * Busca por nome, faixa de valor, categoria e cartão/forma de pagamento.
 * Formulário GET: os filtros ficam na URL e funcionam sem JavaScript.
 */
export function TransactionFilters({ action, sp, cards, categories, hideSource, allowDuplicates }: Props) {
  const active = hasActiveFilters(sp);
  return (
    <form action={action} className="mb-4 grid gap-2 rounded-xl border p-3 sm:grid-cols-2 lg:grid-cols-4">
      {sp.mes && <input type="hidden" name="mes" value={sp.mes} />}
      {sp.ordem && <input type="hidden" name="ordem" value={sp.ordem} />}
      <div className="relative sm:col-span-2">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input name="q" placeholder="Buscar pelo nome ou nota" defaultValue={sp.q} className="h-10 pl-8" aria-label="Buscar pelo nome" />
      </div>
      <NativeSelect name="categoria" defaultValue={sp.categoria ?? ""} aria-label="Categoria">
        <option value="">Todas as categorias</option>
        <option value="none">Sem categoria</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </NativeSelect>
      {!hideSource && (
        <NativeSelect name="origem" defaultValue={sp.origem ?? ""} aria-label="Cartão ou forma de pagamento">
          <option value="">Todos os cartões e formas</option>
          <optgroup label="Cartões">
            {cards.map((c) => (
              <option key={c.id} value={`card:${c.id}`}>
                {c.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Formas de pagamento">
            {PAYMENT_METHODS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </optgroup>
        </NativeSelect>
      )}
      <NativeSelect name="situacao" defaultValue={sp.situacao ?? ""} aria-label="Situação">
        <option value="">Qualquer situação</option>
        <option value="verificar">Não reconheço</option>
        <option value="contestado">Contestados</option>
        {allowDuplicates && <option value="duplicados">Possíveis duplicados</option>}
      </NativeSelect>
      <div className="grid grid-cols-2 gap-2">
        <Input name="min" inputMode="decimal" placeholder="R$ mín." defaultValue={sp.min} className="h-10" aria-label="Valor mínimo" />
        <Input name="max" inputMode="decimal" placeholder="R$ máx." defaultValue={sp.max} className="h-10" aria-label="Valor máximo" />
      </div>
      <div className="flex gap-2">
        <Button type="submit" className="h-10 flex-1">
          Filtrar
        </Button>
        {active && (
          <Link href={buildHref(action, { mes: sp.mes, ordem: sp.ordem })} className={buttonVariants({ variant: "ghost", className: "h-10" })}>
            Limpar
          </Link>
        )}
      </div>
    </form>
  );
}
