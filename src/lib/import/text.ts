/**
 * Utilitários de texto compartilhados pelos leitores de fatura.
 * Tudo aqui é puro (sem DOM, sem servidor) para poder ser testado no Node.
 */

import { parseBRLToCents } from "../money";

/** "Açaí da Esquina" → "ACAI DA ESQUINA" */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

const MONTHS_PT: Record<string, number> = {
  JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6, JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12,
  // inglês, para arquivos exportados em outro idioma
  FEB: 2, APR: 4, MAY: 5, AUG: 8, SEP: 9, OCT: 10, DEC: 12,
};

const pad = (n: number) => String(n).padStart(2, "0");

function validDate(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/**
 * Completa o ano de uma data "dia/mês" usando o mês de referência da fatura:
 * escolhe o ano mais recente em que a data não passa do fim do mês de referência.
 * (Compras parceladas antigas continuam no ano certo.)
 */
export function inferYear(day: number, month: number, referenceMonth: string): string | null {
  const refY = Number(referenceMonth.slice(0, 4));
  const refM = Number(referenceMonth.slice(5, 7));
  const year = month > refM ? refY - 1 : refY;
  return validDate(year, month, day);
}

/**
 * Lê datas nos formatos mais comuns de faturas brasileiras:
 * "12/11/2026", "12/11/26", "12-11-2026", "2026-11-12", "12/11", "12 NOV", "12 de nov".
 */
export function parseDateToken(token: string, referenceMonth: string): string | null {
  const t = normalize(token);
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return validDate(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return validDate(y, +m[2], +m[1]);
  }
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})$/);
  if (m) return inferYear(+m[1], +m[2], referenceMonth);
  m = t.match(/^(\d{1,2})\s*(?:DE\s+)?([A-Z]{3})[A-Z]*\.?(?:\s*(?:DE\s+)?(\d{2,4}))?$/);
  if (m && MONTHS_PT[m[2]]) {
    if (m[3]) {
      const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      return validDate(y, MONTHS_PT[m[2]], +m[1]);
    }
    return inferYear(+m[1], MONTHS_PT[m[2]], referenceMonth);
  }
  return null;
}

/**
 * Lê um valor monetário e diz se ele indica crédito.
 * Aceita "1.234,56", "-45,90", "45,90-", "R$ 45,90", "45,90 CR", "45,90 C", "(45,90)".
 */
export function parseAmountToken(token: string): { cents: number; credit: boolean } | null {
  let s = token.trim().replace(/−/g, "-");
  let credit = false;
  const paren = s.match(/^\((.*)\)$/);
  if (paren) {
    s = paren[1];
    credit = true;
  }
  const suffix = s.match(/\s*(CR|C|D|DB)$/i);
  if (suffix) {
    if (/^C/i.test(suffix[1])) credit = true;
    s = s.slice(0, suffix.index);
  }
  s = s.replace(/^(R\$|BRL)\s*/i, "").replace(/^-\s*R\$\s*/i, "-");
  const cents = parseBRLToCents(s);
  if (cents === null) return null;
  if (cents < 0) credit = !credit;
  return { cents: Math.abs(cents), credit };
}

// ---------------------------------------------------------------------------
// Parcelas, estornos, taxas
// ---------------------------------------------------------------------------

const INSTALLMENT_PATTERNS = [
  /\b(?:PARC(?:ELA)?\.?\s*)(\d{1,2})\s*(?:\/|DE)\s*(\d{1,2})\b/,
  /\(\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\)/,
  /(?:^|\s)(\d{1,2})\s*\/\s*(\d{1,2})\s*$/,
  /\b(\d{1,2})\s+DE\s+(\d{1,2})\s*$/,
];

/** "LOJA X PARC 03/10" → { description: "LOJA X", number: 3, total: 10 } */
export function extractInstallment(description: string): { description: string; number: number | null; total: number | null } {
  const upper = normalize(description);
  for (const re of INSTALLMENT_PATTERNS) {
    const m = upper.match(re);
    if (!m) continue;
    const number = Number(m[1]);
    const total = Number(m[2]);
    if (number >= 1 && total >= 2 && number <= total && total <= 72) {
      // corta no texto original pela mesma posição (normalize preserva o tamanho quando não há espaços duplos)
      const cleaned = description.replace(new RegExp(re.source, "i"), " ").replace(/\s+/g, " ").trim().replace(/[-–·|]+$/, "").trim();
      return { description: cleaned || description, number, total };
    }
  }
  return { description, number: null, total: null };
}

const REFUND_WORDS = /\b(ESTORNO|ESTORNADO|DEVOLUCAO|REEMBOLSO|CREDITO DE|CREDITO EM|CANCELAMENTO|CASHBACK|AJUSTE A CREDITO)\b/;
const FEE_WORDS =
  /\b(IOF|ANUIDADE|JUROS|MULTA|ENCARGOS?|TARIFA|MORA|ROTATIVO|AVALIACAO EMERGENCIAL|SEGURO FATURA|PROTECAO|PARCELAMENTO DE FATURA|ENCARGO|TAXA)\b/;
const PAYMENT_WORDS =
  /^(PAGAMENTO|PAGTO|PAG FAT)\b|PAGAMENTO (EFETUADO|RECEBIDO|DE FATURA|DA FATURA|FATURA|OBRIGADO)|INCLUSAO DE PAGAMENTO/;
const SKIP_WORDS =
  /^TOTAL\b|\b(SALDO|FECHAMENTO|EMISSAO|MELHOR (DIA|DATA)|PROXIMAS? FATURAS?|TOTAL (DA FATURA|DE|DOS|GERAL|A PAGAR|NACIONAL|INTERNACIONAL)|SUBTOTAL|LIMITE|PAGAMENTO MINIMO|VALOR MINIMO|COTACAO|DOLAR DE CONVERSAO|VENCIMENTO)\b/;

export function looksLikeRefund(description: string): boolean {
  return REFUND_WORDS.test(normalize(description));
}

export function looksLikeFee(description: string): boolean {
  return FEE_WORDS.test(normalize(description));
}

/** Pagamento da fatura anterior: não é gasto nem estorno, é ignorado. */
export function looksLikePayment(description: string): boolean {
  return PAYMENT_WORDS.test(normalize(description));
}

/** Linhas de resumo/cabeçalho que não são lançamentos. */
export function looksLikeSummary(description: string): boolean {
  return SKIP_WORDS.test(normalize(description));
}

// ---------------------------------------------------------------------------
// Bancos
// ---------------------------------------------------------------------------

const BANKS: [RegExp, string][] = [
  [/NUBANK|NU PAGAMENTOS/, "Nubank"],
  [/ITAU|ITAUCARD|PERSONNALITE/, "Itaú"],
  [/BRADESCO|BRADESCARD/, "Bradesco"],
  [/SANTANDER/, "Santander"],
  [/BANCO INTER|\bINTER\b/, "Inter"],
  [/C6 ?BANK|BANCO C6/, "C6 Bank"],
  [/CAIXA ECONOMICA|\bCAIXA\b/, "Caixa"],
  [/BANCO DO BRASIL|OUROCARD/, "Banco do Brasil"],
  [/\bXP\b|XP INVESTIMENTOS/, "XP"],
  [/PICPAY/, "PicPay"],
  [/MERCADO PAGO/, "Mercado Pago"],
  [/\bNEON\b/, "Neon"],
  [/BANCO PAN|\bPAN\b/, "Pan"],
  [/SICREDI/, "Sicredi"],
  [/SICOOB/, "Sicoob"],
  [/BTG/, "BTG Pactual"],
  [/PORTO SEGURO|PORTO BANK/, "Porto Bank"],
  [/WILL ?BANK/, "Will Bank"],
  [/ITI\b/, "iti"],
  [/BANCO ORIGINAL/, "Original"],
  [/AMERICAN EXPRESS|AMEX/, "Amex"],
];

export function detectBank(text: string): string | null {
  const t = normalize(text.slice(0, 20000));
  for (const [re, name] of BANKS) if (re.test(t)) return name;
  return null;
}

/** Se a maioria dos valores veio negativa, o arquivo usa "gasto = negativo" (extrato de conta). */
export function shouldFlipSigns(signs: boolean[]): boolean {
  const negatives = signs.filter(Boolean).length;
  return negatives > signs.length / 2;
}
