import type { ParseContext, ParseResult } from "./types";
import { detectBank, normalize, parseAmountToken, parseDateToken } from "./text";
import { finalizeRows, type RawRow } from "./finalize";

/**
 * Leitor genérico do TEXTO de faturas em PDF, baseado em regras (sem IA).
 *
 * Toda fatura de cartão, de qualquer banco, lista os lançamentos como
 * "DATA  DESCRIÇÃO  VALOR". O leitor procura esse padrão em cada pedaço de linha,
 * inclusive quando a fatura tem duas colunas lado a lado (Itaú, Bradesco...),
 * e quando a data e o valor ficam em linhas separadas da descrição.
 * Quadros de "próximas faturas" (parcelas futuras) são ignorados.
 */

const MONTH = "(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)[A-Z]*\\.?";
const DATE_RE = `(?:\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?|\\d{1,2}\\s*(?:DE\\s+)?${MONTH}(?:\\s*(?:DE\\s+)?\\d{4})?)`;
// valor com vírgula decimal: "1.234,56", "- R$ 45,90", "45,90-", "45,90 C"
const AMOUNT_RE = `(?:-\\s*)?(?:R\\$\\s*)?(?:-\\s*)?\\d{1,3}(?:\\.\\d{3})*,\\d{2}(?:\\s?-|\\s(?:CR?|D)\\b)?`;

/** "DATA descrição VALOR", repetido quantas vezes aparecer no pedaço. */
const ENTRY = new RegExp(`(?:^|\\s)(${DATE_RE})\\s+(.+?)\\s+(${AMOUNT_RE})(?=\\s+${DATE_RE}\\s|\\s*$)`, "g");
const DATE_ONLY_START = new RegExp(`^(${DATE_RE})\\s+(.+)$`);
const AMOUNT_AT_END = new RegExp(`^(.*?)\\s*(${AMOUNT_RE})$`);
const AMOUNT_ONLY = new RegExp(`^${AMOUNT_RE}$`);

/** Valor em moeda estrangeira antes do valor em reais: "USD 10,00  55,00". */
const FOREIGN_AMOUNT = /\s(?:US\$|USD|EUR|€|U\$)\s*\d{1,3}(?:\.\d{3})*,\d{2}$/i;

/** Início do quadro de parcelas futuras: não são lançamentos desta fatura. */
const FUTURE_SECTION = /PROXIMAS FATURAS|FATURAS FUTURAS|LANCAMENTOS FUTUROS|PARCELAS FUTURAS|PARCELAS A VENCER/;
/** Um novo quadro de lançamentos atuais volta a ser lido. */
const CURRENT_SECTION = /^LANCAMENTOS|COMPRAS E SAQUES|PRODUTOS E SERVICOS|DESPESAS DO MES|TRANSACOES DE/;

/**
 * Divide a linha nos espaços largos entre colunas (o extrator de PDF marca esses
 * espaços com 3+ espaços). Um valor solto, alinhado à direita longe da descrição,
 * é juntado de volta ao pedaço anterior.
 */
function toChunks(line: string): string[] {
  const parts = line
    .replace(/−/g, "-")
    .split(/\s{3,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const chunks: string[] = [];
  for (const part of parts) {
    const prev = chunks[chunks.length - 1];
    if (prev && AMOUNT_ONLY.test(normalize(part)) && !AMOUNT_AT_END.test(normalize(prev))) {
      chunks[chunks.length - 1] = `${prev} ${part}`;
    } else {
      chunks.push(part);
    }
  }
  return chunks;
}

/** A descrição precisa ter pelo menos uma palavra (não só "R$", "=" ou números). */
function hasWords(text: string): boolean {
  return /[A-Za-zÀ-ú]{2,}/.test(text.replace(/R\$|US\$|USD|BRL/gi, ""));
}

function cleanDescription(desc: string): string {
  return desc
    .replace(FOREIGN_AMOUNT, "")
    .replace(/\s+(?:R\$|US\$|USD)\s*$/i, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .trim();
}

function findTotal(text: string): number | null {
  const lines = text.split("\n").map(normalize);
  const money = "(-?\\s?R?\\$?\\s?\\d{1,3}(?:\\.\\d{3})*,\\d{2})";
  const patterns = [
    new RegExp(`TOTAL (?:DESTA |DA |DA SUA |DE SUA )?FATURA(?! ANTERIOR)[^\\d-]*?${money}`),
    new RegExp(`TOTAL DOS LANCAMENTOS ATUAIS[^\\d-]*?${money}`),
    new RegExp(`TOTAL A PAGAR[^\\d-]*?${money}`),
    new RegExp(`VALOR (?:TOTAL )?(?:DA FATURA|A PAGAR)[^\\d-]*?${money}`),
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

  const chunks = text.split("\n").flatMap(toChunks);

  const raw: RawRow[] = [];
  let pendingDate: { date: string; text: string } | null = null;
  let inFutureSection = false;
  let futureSkipped = 0;

  for (const chunk of chunks) {
    const upper = normalize(chunk);

    if (FUTURE_SECTION.test(upper) && !upper.startsWith("TOTAL")) {
      inFutureSection = true;
      pendingDate = null;
      continue;
    }
    if (inFutureSection && CURRENT_SECTION.test(upper)) inFutureSection = false;

    let matched = false;
    for (const m of upper.matchAll(ENTRY)) {
      const date = parseDateToken(m[1], refMonth);
      const amount = parseAmountToken(m[3].replace(/\s+/g, " "));
      if (!date || !amount) continue;
      // usa o texto original (com acentos/minúsculas) na mesma posição
      const start = (m.index ?? 0) + m[0].indexOf(m[2], m[0].indexOf(m[1]) + m[1].length);
      const description = cleanDescription(chunk.slice(start, start + m[2].length));
      if (!hasWords(description)) continue;
      matched = true;
      if (inFutureSection) futureSkipped++;
      else raw.push({ date, description, cents: amount.cents, credit: amount.credit });
    }
    if (matched) {
      pendingDate = null;
      continue;
    }

    // Lançamento quebrado em linhas: "12/11 LOJA X" e o valor na linha seguinte
    const amountOnly = upper.match(AMOUNT_AT_END);
    if (pendingDate && amountOnly) {
      const amount = parseAmountToken(amountOnly[2]);
      const extra = cleanDescription(chunk.slice(0, amountOnly[1].length));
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

    const dateStart = inFutureSection ? null : upper.match(DATE_ONLY_START);
    const date = dateStart ? parseDateToken(dateStart[1], refMonth) : null;
    pendingDate = date && hasWords(dateStart![2]) ? { date, text: chunk.slice(chunk.length - dateStart![2].length) } : null;
  }

  const items = finalizeRows(raw, warnings);
  if (futureSkipped) {
    warnings.push(`${futureSkipped} parcela(s) de próximas faturas ignorada(s) — elas entram quando a fatura delas chegar.`);
  }
  if (items.length === 0) {
    warnings.push(
      text.trim().length < 50
        ? "O PDF não tem texto (parece ser uma imagem escaneada). Tente baixar a fatura de novo pelo app do banco ou use CSV/OFX."
        : "Não reconheci lançamentos neste PDF. Confira o texto extraído abaixo ou tente o CSV/OFX do banco.",
    );
  }

  return { items, warnings, bank: detectBank(text), statementTotalCents: findTotal(text), dueDate };
}
