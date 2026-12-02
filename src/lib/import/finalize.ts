import type { ParsedItem } from "./types";
import { extractInstallment, looksLikeFee, looksLikePayment, looksLikeRefund, looksLikeSummary } from "./text";

/** Linha crua, antes de aplicar as regras comuns a todos os formatos. */
export type RawRow = {
  date: string;
  description: string;
  cents: number;
  /** Valor veio como crédito (negativo, "CR", entre parênteses...). */
  credit: boolean;
  installmentNumber?: number | null;
  installmentTotal?: number | null;
};

/**
 * Aplica as regras comuns: separa parcela, detecta estorno e taxa,
 * ignora pagamentos da fatura anterior e linhas de resumo.
 */
export function finalizeRows(rows: RawRow[], warnings: string[]): ParsedItem[] {
  const items: ParsedItem[] = [];
  let payments = 0;
  let summaries = 0;

  for (const row of rows) {
    const description = row.description.replace(/\s+/g, " ").trim();
    if (!description || row.cents <= 0) continue;
    if (looksLikeSummary(description)) {
      summaries++;
      continue;
    }
    if (looksLikePayment(description)) {
      payments++;
      continue;
    }

    let number = row.installmentNumber ?? null;
    let total = row.installmentTotal ?? null;
    let desc = description;
    if (number === null) {
      const inst = extractInstallment(description);
      desc = inst.description;
      number = inst.number;
      total = inst.total;
    }

    items.push({
      date: row.date,
      description: desc,
      amountCents: row.cents,
      isRefund: row.credit || looksLikeRefund(desc),
      isFee: looksLikeFee(desc),
      installmentNumber: number,
      installmentTotal: total,
    });
  }

  if (payments) warnings.push(`${payments} pagamento(s) da fatura anterior ignorado(s) — não são gastos.`);
  if (summaries) warnings.push(`${summaries} linha(s) de resumo/total ignorada(s).`);
  // Ordem cronológica (faturas em duas colunas são lidas fora de ordem)
  return items.sort((a, b) => a.date.localeCompare(b.date));
}
