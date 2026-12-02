import { parseBRLToCents } from "@/lib/money";
import { isISODate, monthInputToISO, monthOf, todayISO } from "@/lib/dates";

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
  /** Ordem da lista: "recentes" (padrão), "antigos", "maior", "menor". */
  ordem?: string;
  /** Período pela data da compra ("YYYY-MM-DD"), só em Lançamentos. */
  de?: string;
  ate?: string;
};

export const SORT_OPTIONS = [
  { value: "recentes", label: "Mais recentes" },
  { value: "antigos", label: "Mais antigos" },
  { value: "maior", label: "Maior valor" },
  { value: "menor", label: "Menor valor" },
] as const;
export type SortOrder = (typeof SORT_OPTIONS)[number]["value"];

export function sortFromParams(sp: FilterParams): SortOrder {
  return SORT_OPTIONS.some((o) => o.value === sp.ordem) ? (sp.ordem as SortOrder) : "recentes";
}

/** Ordena sem mudar a lista original. Empates mantêm a ordem que veio do banco. */
export function sortTransactions<T extends { purchase_date: string; amount_cents: number; is_refund: boolean }>(list: T[], order: SortOrder): T[] {
  const value = (t: T) => (t.is_refund ? -t.amount_cents : t.amount_cents);
  const copy = [...list];
  if (order === "antigos") return copy.sort((a, b) => a.purchase_date.localeCompare(b.purchase_date));
  if (order === "maior") return copy.sort((a, b) => value(b) - value(a));
  if (order === "menor") return copy.sort((a, b) => value(a) - value(b));
  return copy; // "recentes": já vem do banco do mais novo para o mais antigo
}

export const FILTER_KEYS = ["origem", "categoria", "q", "min", "max", "situacao"] as const;

export function hasActiveFilters(sp: FilterParams): boolean {
  return FILTER_KEYS.some((k) => Boolean(sp[k]));
}

/** "mes" da URL → mês de referência; "todos" → undefined. */
export function monthFromParams(sp: FilterParams): string | undefined {
  if (sp.mes === "todos") return undefined;
  return monthInputToISO(sp.mes ?? "") ?? monthOf(todayISO());
}

/** Lançamentos: sem "mes" na URL mostra todos os meses (o mês é um filtro como os outros). */
export function optionalMonthFromParams(sp: FilterParams): string | undefined {
  return monthInputToISO(sp.mes ?? "") ?? undefined;
}

/** Período "de"/"ate" da URL (datas inválidas são ignoradas). */
export function dateRangeFromParams(sp: FilterParams): { fromDate?: string; toDate?: string } {
  return {
    fromDate: sp.de && isISODate(sp.de) ? sp.de : undefined,
    toDate: sp.ate && isISODate(sp.ate) ? sp.ate : undefined,
  };
}

/** Ordenação em dois botões: Data (recentes ⇄ antigos) e Valor (maior ⇄ menor). */
export const SORT_TOGGLES = [
  { key: "data", label: "Data", first: "recentes", second: "antigos" },
  { key: "valor", label: "Valor", first: "maior", second: "menor" },
] as const;

/** Filtros da URL no formato da consulta de lançamentos. */
export function toQueryFilters(sp: FilterParams) {
  return {
    source: sp.origem || undefined,
    // "a,b,none": várias categorias (none = sem categoria)
    categoryIds: sp.categoria ? sp.categoria.split(",").filter(Boolean) : undefined,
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
  if (sp.ordem) out.ordem = sp.ordem;
  if (sp.de) out.de = sp.de;
  if (sp.ate) out.ate = sp.ate;
  return out;
}
