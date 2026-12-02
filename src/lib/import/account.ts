import type { PaymentMethod } from "../types";
import type { ParsedItem, ParseResult } from "./types";
import { detectBank, looksLikeFee, normalize, parseAmountToken, parseDateToken } from "./text";

/**
 * Extrato de CONTA CORRENTE (não fatura de cartão), baseado em regras (sem IA).
 *
 * No extrato, saída de dinheiro vem negativa (ou com "D") e entrada vem positiva (ou "C").
 * Só as saídas viram lançamentos. Ficam de fora:
 *  - entradas (Pix recebido, salário): o Bufunfa controla gastos, não receitas;
 *  - aplicações e resgates (cofrinhos, poupança, CDB): é dinheiro guardado, não gasto;
 *  - pagamento de fatura de cartão: os gastos já entram pela importação da fatura;
 *  - linhas de saldo.
 */

/** Linha do extrato com o sentido do dinheiro. */
export type AccountRow = { date: string; description: string; cents: number; outflow: boolean };

const SAVINGS = /COFRINHO|APLICACAO|RESGATE|POUPANCA|INVESTIMENTO|\bCDB\b|\bLCI\b|\bLCA\b|TESOURO|RENDIMENTO|CAIXINHA/;
const CARD_BILL = /\bFATURA\b|CARTAO DE CREDITO|PAGTO CARTAO|PAG CARTAO/;
const BALANCE = /^SALDO\b|\bSALDO (ANTERIOR|DO DIA|FINAL|DISPONIVEL|EM CONTA)\b|^S\s?A\s?L\s?D\s?O/;

/** Forma de pagamento pela descrição do extrato. */
export function accountPaymentMethod(description: string): PaymentMethod {
  const d = normalize(description);
  if (/\bPIX\b/.test(d)) return "pix";
  if (/BOLETO|CONVENIO|\bTITULO\b/.test(d)) return "boleto";
  if (/\bSAQUE\b/.test(d)) return "dinheiro";
  if (/\bTED\b|\bDOC\b|TRANSF/.test(d)) return "outro";
  return "debito";
}

/** Sentido do valor: "-45,90", "45,90 D" = saída; "45,90", "45,90 C" = entrada. */
export function accountAmount(token: string): { cents: number; outflow: boolean } | null {
  const t = token.trim();
  const amount = parseAmountToken(t.replace(/\s*(D|DB)$/i, ""));
  if (!amount) return null;
  if (/\s(D|DB)$/i.test(t)) return { cents: amount.cents, outflow: true };
  if (/\s(C|CR)$/i.test(t)) return { cents: amount.cents, outflow: false };
  // parseAmountToken marca negativo como "credit"; aqui negativo é saída
  return { cents: amount.cents, outflow: amount.credit };
}

/** "PAGAMENTO DE PIX QR  KEETA ...  CODE  LTDA" (coluna quebrada) → "PAGAMENTO DE PIX QR CODE KEETA ... LTDA" */
function tidy(description: string): string {
  return description
    .replace(/\s+/g, " ")
    .replace(/\bPIX QR\b\s+(?!CODE\b)(.*?)\s*\bCODE\b/i, "PIX QR CODE $1")
    .trim();
}

/**
 * Aplica as regras do extrato: separa saídas, ignora o que não é gasto e
 * sugere desmarcar transferências para o próprio titular.
 */
export function finalizeAccountRows(rows: AccountRow[], warnings: string[], holderName: string | null): ParsedItem[] {
  const holder = holderName ? normalize(holderName).split(" ").slice(0, 2).join(" ") : null;
  const items: ParsedItem[] = [];
  let inflows = 0;
  let savings = 0;
  let bills = 0;
  let self = 0;

  for (const row of rows) {
    const description = tidy(row.description);
    const d = normalize(description);
    if (!description || row.cents <= 0 || BALANCE.test(d)) continue;
    if (SAVINGS.test(d)) {
      savings++;
      continue;
    }
    if (!row.outflow) {
      inflows++;
      continue;
    }
    if (CARD_BILL.test(d)) {
      bills++;
      continue;
    }
    const toSelf = Boolean(holder && holder.includes(" ") && d.includes(holder));
    if (toSelf) self++;
    items.push({
      date: row.date,
      description,
      amountCents: row.cents,
      isRefund: false,
      isFee: looksLikeFee(description),
      installmentNumber: null,
      installmentTotal: null,
      paymentMethod: accountPaymentMethod(description),
      uncheckedReason: toSelf ? "para você mesmo" : undefined,
    });
  }

  if (inflows) warnings.push(`${inflows} entrada(s) ignorada(s) (Pix recebido, salário…): o Bufunfa soma só o que saiu.`);
  if (savings) warnings.push(`${savings} aplicação(ões)/resgate(s) ignorado(s): dinheiro guardado não é gasto.`);
  if (bills) warnings.push(`${bills} pagamento(s) de fatura ignorado(s): esses gastos entram pela importação da fatura do cartão.`);
  if (self) warnings.push(`${self} transferência(s) para você mesmo vieram desmarcadas.`);
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

const AMOUNT = "-?\\s?(?:R\\$\\s?)?\\d{1,3}(?:\\.\\d{3})*,\\d{2}(?:\\s?(?:D|C|DB|CR)\\b)?";
/** "DATA descrição VALOR [SALDO]" */
const LINE = new RegExp(`^(\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)\\s+(.*?)\\s*(${AMOUNT})(?:\\s+(${AMOUNT}))?$`, "i");
const HEADER = /^DATA\b.*\b(LANCAMENTO|DESCRICAO|HISTORICO|VALOR)/;

function hasWords(text: string): boolean {
  return /[A-Za-zÀ-ú]{2,}/.test(text.replace(/R\$/g, ""));
}

/** Nome do titular: primeira linha só com letras maiúsculas, antes da linha do CPF. */
function findHolder(lines: string[]): string | null {
  const first = lines.slice(0, 4);
  const cpfAt = first.findIndex((l) => /\bCPF\b/i.test(l));
  if (cpfAt <= 0) return null;
  const name = first[cpfAt - 1].trim();
  return /^[A-ZÀ-Ú ]{5,}$/.test(name) && name.includes(" ") ? name : null;
}

export function parseAccountPdfText(text: string, referenceMonth: string): ParseResult {
  const warnings: string[] = [];
  const lines = text.split("\n").map((l) => l.replace(/−/g, "-").replace(/\s+/g, " ").trim()).filter(Boolean);
  const rows: AccountRow[] = [];
  let last: AccountRow | null = null;

  for (const line of lines) {
    const upper = normalize(line);
    if (HEADER.test(upper)) {
      last = null;
      continue;
    }
    const m = line.match(LINE);
    if (m) {
      const date = parseDateToken(m[1], referenceMonth);
      const amount = accountAmount(m[3]);
      // "02/12/2026 1.234,56" sem descrição = saldo do dia
      if (!date || !amount || !hasWords(m[2])) {
        last = null;
        continue;
      }
      last = { date, description: m[2], cents: amount.cents, outflow: amount.outflow };
      rows.push(last);
      continue;
    }
    // Nome que quebrou para a linha de baixo ("PIX ENVIADO FULANO DE" / "TAL SILVA")
    if (last && hasWords(line) && line === line.toUpperCase() && line.length <= 60 && !/\d{2}\/\d{2}/.test(line)) {
      last.description += ` ${line}`;
      continue;
    }
    last = null;
  }

  const items = finalizeAccountRows(rows, warnings, findHolder(lines));
  if (rows.length === 0) {
    warnings.push(
      text.trim().length < 50
        ? "O PDF não tem texto (parece ser uma imagem escaneada). Tente o OFX ou CSV do extrato."
        : "Não reconheci lançamentos neste extrato. Confira o texto extraído abaixo ou tente o OFX/CSV do banco.",
    );
  }
  return { items, warnings, bank: detectBank(text), statementTotalCents: null, dueDate: null };
}
