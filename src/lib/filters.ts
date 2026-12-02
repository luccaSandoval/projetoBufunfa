import { parseBRLToCents } from "@/lib/money";
import { monthInputToISO, monthOf, todayISO } from "@/lib/dates";

/** Parâmetros de busca (na URL) usados por Lançamentos, Resumo e Faturas. */
export type FilterParams = {
  mes?: string;
  origem?: string;
  categoria?: string;
  q?: string;
  min?: string;
  max?: string;
  /** Situação: "verificar" (não reconheço), "contestado", "duplicados" (só em Lançamentos). */
  situacao?: string;
};

export const FILTER_KEYS = ["origem", "categoria", "q", "min", "max", "situacao"] as const;

export function hasActiveFilters(sp: FilterParams): boolean {
  return FILTER_KEYS.some((k) => Boolean(sp[k]));
}

/** "mes" da URL → mês de referência; "todos" → undefined. */
export function monthFromParams(sp: FilterParams): string | undefined {
  if (sp.mes === "todos") return undefined;
  return monthInputToISO(sp.mes ?? "") ?? monthOf(todayISO());
}

/** Filtros da URL no formato da consulta de lançamentos. */
export function toQueryFilters(sp: FilterParams) {
  return {
    source: sp.origem || undefined,
    categoryId: sp.categoria || undefined,
    q: sp.q || undefined,
    minCents: sp.min ? (parseBRLToCents(sp.min) ?? undefined) : undefined,
    maxCents: sp.max ? (parseBRLToCents(sp.max) ?? undefined) : undefined,
    reviewStatus: sp.situacao === "verificar" ? ("nao_reconhecido" as const) : sp.situacao === "contestado" ? ("contestado" as const) : undefined,
  };
}

/** Monta uma URL mantendo os filtros atuais e trocando só o que veio em `patch`. */
export function buildHref(path: string, base: FilterParams, patch: Partial<FilterParams> = {}): string {
  const params = new URLSearchParams();
  const merged: Record<string, string | undefined> = { mes: base.mes, ...pick(base), ...patch };
  for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
  const s = params.toString();
  return s ? `${path}?${s}` : path;
}

function pick(sp: FilterParams): FilterParams {
  const out: FilterParams = {};
  for (const k of FILTER_KEYS) if (sp[k]) out[k] = sp[k];
  return out;
}
