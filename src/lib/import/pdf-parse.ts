import type { ParseContext, ParseResult } from "./types";
import { detectBank, normalize, parseAmountToken, parseDateToken } from "./text";
import { finalizeRows, type RawRow } from "./finalize";

/**
 * Leitor genérico do TEXTO de faturas em PDF, baseado em regras (sem IA).
 *
 * Toda fatura de cartão, de qualquer banco, lista os lançamentos como
 * "DATA  DESCRIÇÃO  VALOR". O leitor procura esse padrão em cada linha,
 * inclusive quando a fatura tem duas colunas lado a lado (Itaú, Bradesco...),
 * e quando a data e o valor ficam em linhas separadas da descrição.
 */

const MONTH = "(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)[A-Z]*\\.?";
const DATE_RE = `(?:\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?|\\d{1,2}\\s*(?:DE\\s+)?${MONTH}(?:\\s*(?:DE\\s+)?\\d{4})?)`;
// valor com vírgula decimal: "1.234,56", "- R$ 45,90", "45,90-", "45,90 C"
const AMOUNT_RE = `(?:-\\s*)?(?:R\\$\\s*)?(?:-\\s*)?\\d{1,3}(?:\\.\\d{3})*,\\d{2}(?:\\s?-|\\s(?:CR?|D)\\b)?`;

/** "DATA descrição VALOR", repetido quantas vezes aparecer na linha. */
const ENTRY = new RegExp(`(?:^|\\s)(${DATE_RE})\\s+(.+?)\\s+(${AMOUNT_RE})(?=\\s+${DATE_RE}\\s|\\s*$)`, "g");
const DATE_ONLY_START = new RegExp(`^(${DATE_RE})\\s+(.+)$`);
const AMOUNT_AT_END = new RegExp(`^(.*?)\\s*(${AMOUNT_RE})$`);

/** Valor em moeda estrangeira antes do valor em reais: "USD 10,00  55,00". */
const FOREIGN_AMOUNT = /\s(?:US\$|USD|EUR|€|U\$)\s*\d{1,3}(?:\.\d{3})*,\d{2}$/i;

function cleanDescription(desc: string): string {
  return desc
    .replace(FOREIGN_AMOUNT, "")
    .replace(/\s+(?:R\$|US\$|USD)\s*$/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function findTotal(text: string): number | null {
  const lines = text.split("\n").map(normalize);
  const patterns = [
    /TOTAL (?:DESTA |DA |DA SUA |DE SUA )?FATURA[^\d-]*?(-?\s?R?\$?\s?\d{1,3}(?:\.\d{3})*,\d{2})/,
    /TOTAL A PAGAR[^\d-]*?(R?\$?\s?\d{1,3}(?:\.\d{3})*,\d{2})/,
    /VALOR (?:TOTAL )?(?:DA FATURA|A PAGAR)[^\d-]*?(R?\$?\s?\d{1,3}(?:\.\d{3})*,\d{2})/,
  ];
  for (const re of patterns) {
    for (const line of lines) {
      const m = line.match(re);
      const amount = m ? parseAmountToken(m[1]) : null;
      if (amount && amount.cents > 0) return amount.cents;
    }
  }
  return null;
}

function findDueDate(text: string, referenceMonth: string): string | null {
  const t = normalize(text);
  const m = t.match(new RegExp(`VENCIMENTO(?: EM| DA FATURA)?:?\\s*(${DATE_RE})`));
  return m ? parseDateToken(m[1], referenceMonth) : null;
}

export function parsePdfText(text: string, ctx: ParseContext): ParseResult {
  const warnings: string[] = [];
  const dueDate = findDueDate(text, ctx.referenceMonth);
  // Se o vencimento foi encontrado, ele é a melhor referência para completar o ano das datas
  const refMonth = dueDate ? `${dueDate.slice(0, 7)}-01` : ctx.referenceMonth;

  const lines = text
    .split("\n")
    .map((l) => l.replace(/−/g, "-").replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const raw: RawRow[] = [];
  let pendingDate: { date: string; text: string } | null = null;

  for (const line of lines) {
    const upper = normalize(line);
    let matched = false;

    for (const m of upper.matchAll(ENTRY)) {
      const date = parseDateToken(m[1], refMonth);
      const amount = parseAmountToken(m[3].replace(/\s+/g, " "));
      if (!date || !amount) continue;
      // usa o texto original (com acentos/minúsculas) na mesma posição
      const start = (m.index ?? 0) + m[0].indexOf(m[2], m[0].indexOf(m[1]) + m[1].length);
      const description = cleanDescription(line.slice(start, start + m[2].length));
      if (!/[A-Za-zÀ-ú]/.test(description)) continue;
      raw.push({ date, description, cents: amount.cents, credit: amount.credit });
      matched = true;
    }
    if (matched) {
      pendingDate = null;
      continue;
    }

    // Lançamento quebrado em linhas: "12/11 LOJA X" e o valor na linha seguinte
    const amountOnly = upper.match(AMOUNT_AT_END);
    if (pendingDate && amountOnly) {
      const amount = parseAmountToken(amountOnly[2]);
      const extra = cleanDescription(line.slice(0, amountOnly[1].length));
      if (amount) {
        raw.push({
          date: pendingDate.date,
          description: `${pendingDate.text} ${extra}`.trim(),
          cents: amount.cents,
          credit: amount.credit,
        });
      }
      pendingDate = null;
      continue;
    }

    const dateStart = upper.match(DATE_ONLY_START);
    const date = dateStart ? parseDateToken(dateStart[1], refMonth) : null;
    pendingDate = date && /[A-Z]/.test(dateStart![2]) ? { date, text: line.slice(line.length - dateStart![2].length) } : null;
  }

  const items = finalizeRows(raw, warnings);
  if (items.length === 0) {
    warnings.push(
      text.trim().length < 50
        ? "O PDF não tem texto (parece ser uma imagem escaneada). Tente baixar a fatura de novo pelo app do banco ou use CSV/OFX."
        : "Não reconheci lançamentos neste PDF. Confira o texto extraído abaixo ou tente o CSV/OFX do banco.",
    );
  }

  return { items, warnings, bank: detectBank(text), statementTotalCents: findTotal(text), dueDate };
}
