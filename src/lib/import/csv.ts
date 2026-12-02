import Papa from "papaparse";
import type { ParseContext, ParseResult } from "./types";
import { detectBank, normalize, parseAmountToken, parseDateToken, shouldFlipSigns } from "./text";
import { finalizeRows, type RawRow } from "./finalize";
import { finalizeAccountRows } from "./account";

/**
 * CSV de qualquer banco: descobre as colunas pelo cabeçalho
 * (data / descrição / valor / parcela) e, sem cabeçalho conhecido,
 * pelo conteúdo de cada coluna.
 */

const HEADER_HINTS = {
  date: /^(DATA|DATE|DT)( (DA |DE )?(COMPRA|TRANSACAO|LANCAMENTO|MOVIMENTO))?$|^DATA/,
  description: /DESCRI|TITLE|TITULO|ESTABELECIMENTO|LANCAMENTO|HISTORICO|MEMO|DETALHE|LOJA|NOME$/,
  amountBRL: /VALOR.*(R\$|REAIS|BRL)|^VALOR$|^AMOUNT$|^VALOR \(R\$\)$|^VALOR EM R\$$|^QUANTIA$/,
  amount: /VALOR|AMOUNT|QUANTIA/,
  installment: /^PARCELA|^PARCELAS|INSTALLMENT/,
  type: /^TIPO|^TYPE|D\/C|DEBITO\/CREDITO/,
};

function findColumn(headers: string[], re: RegExp, exclude: number[] = []): number {
  return headers.findIndex((h, i) => !exclude.includes(i) && re.test(h));
}

function guessByContent(rows: string[][], ctx: ParseContext) {
  const width = Math.max(...rows.map((r) => r.length));
  const sample = rows.slice(0, 30);
  const score = (col: number, test: (v: string) => boolean) =>
    sample.filter((r) => r[col] !== undefined && r[col].trim() && test(r[col])).length;

  let date = -1;
  let amount = -1;
  let description = -1;
  let best = 0;
  for (let c = 0; c < width; c++) {
    const s = score(c, (v) => parseDateToken(v, ctx.referenceMonth) !== null);
    if (s > best) [best, date] = [s, c];
  }
  best = 0;
  for (let c = width - 1; c >= 0; c--) {
    if (c === date) continue;
    const s = score(c, (v) => /\d/.test(v) && parseAmountToken(v) !== null);
    if (s > best) [best, amount] = [s, c];
  }
  best = 0;
  for (let c = 0; c < width; c++) {
    if (c === date || c === amount) continue;
    const len = sample.reduce((sum, r) => sum + (/[A-Za-z]/.test(r[c] ?? "") ? (r[c] ?? "").length : 0), 0);
    if (len > best) [best, description] = [len, c];
  }
  return { date, amount, description };
}

/** `mode: "account"`: extrato de conta (só as saídas viram lançamentos). */
export function parseCsv(content: string, ctx: ParseContext, mode: "card" | "account" = "card"): ParseResult {
  const warnings: string[] = [];
  const parsed = Papa.parse<string[]>(content.replace(/^﻿/, ""), { skipEmptyLines: "greedy" });
  const rows = parsed.data.filter((r) => r.some((c) => c.trim()));
  if (rows.length === 0) return { items: [], warnings: ["O arquivo está vazio."], bank: null, statementTotalCents: null, dueDate: null };

  // Procura a linha de cabeçalho nas primeiras linhas (alguns bancos colocam um título antes)
  let headerRow = -1;
  let cols = { date: -1, description: -1, amount: -1, installment: -1, type: -1 };
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const headers = rows[i].map((h) => normalize(h));
    const date = findColumn(headers, HEADER_HINTS.date);
    let amount = findColumn(headers, HEADER_HINTS.amountBRL, [date]);
    if (amount < 0) amount = findColumn(headers, HEADER_HINTS.amount, [date]);
    // "Descrição" tem prioridade sobre "Histórico", "Nome" etc.
    let description = findColumn(headers, /DESCRI|TITLE|ESTABELECIMENTO/, [date, amount]);
    if (description < 0) description = findColumn(headers, HEADER_HINTS.description, [date, amount]);
    if (date >= 0 && amount >= 0 && description >= 0) {
      headerRow = i;
      cols = {
        date,
        description,
        amount,
        installment: findColumn(headers, HEADER_HINTS.installment, [date, amount, description]),
        type: findColumn(headers, HEADER_HINTS.type, [date, amount, description]),
      };
      break;
    }
  }

  let body = rows;
  if (headerRow >= 0) {
    body = rows.slice(headerRow + 1);
  } else {
    const guess = guessByContent(rows, ctx);
    if (guess.date < 0 || guess.amount < 0 || guess.description < 0) {
      return {
        items: [],
        warnings: ["Não encontrei as colunas de data, descrição e valor neste CSV."],
        bank: detectBank(content),
        statementTotalCents: null,
        dueDate: null,
      };
    }
    cols = { ...guess, installment: -1, type: -1 };
    warnings.push("O CSV não tinha cabeçalho conhecido; as colunas foram deduzidas pelo conteúdo.");
  }

  const raw: (RawRow & { negative: boolean; typeCredit: boolean })[] = [];
  let skipped = 0;
  for (const r of body) {
    const date = parseDateToken(r[cols.date] ?? "", ctx.referenceMonth);
    const amount = parseAmountToken(r[cols.amount] ?? "");
    const description = (r[cols.description] ?? "").trim();
    if (!date || !amount || !description) {
      skipped++;
      continue;
    }
    const type = cols.type >= 0 ? normalize(r[cols.type] ?? "") : "";
    const typeCredit = /^C|CREDIT|ENTRADA|ESTORNO/.test(type) && !/COMPRA/.test(type);
    let installmentNumber: number | null = null;
    let installmentTotal: number | null = null;
    if (cols.installment >= 0) {
      const m = (r[cols.installment] ?? "").match(/(\d{1,2})\s*(?:\/|DE|de)\s*(\d{1,2})/);
      if (m && +m[2] >= 2 && +m[1] <= +m[2]) [installmentNumber, installmentTotal] = [+m[1], +m[2]];
    }
    raw.push({
      date,
      description,
      cents: amount.cents,
      credit: amount.credit,
      negative: amount.credit,
      typeCredit,
      installmentNumber,
      installmentTotal,
    });
  }

  if (mode === "account") {
    const items = finalizeAccountRows(
      raw.map((r) => ({ date: r.date, description: r.description, cents: r.cents, outflow: r.negative && !r.typeCredit })),
      warnings,
      null,
    );
    if (skipped) warnings.push(`${skipped} linha(s) sem data, descrição ou valor ignorada(s).`);
    return { items, warnings, bank: detectBank(content), statementTotalCents: null, dueDate: null };
  }

  // Extrato de conta: gasto vem negativo. Inverte para gasto = positivo.
  if (shouldFlipSigns(raw.map((r) => r.negative))) {
    for (const r of raw) r.credit = !r.credit;
  }
  for (const r of raw) if (r.typeCredit) r.credit = true;

  const items = finalizeRows(raw, warnings);
  if (skipped) warnings.push(`${skipped} linha(s) sem data, descrição ou valor ignorada(s).`);
  return { items, warnings, bank: detectBank(content), statementTotalCents: null, dueDate: null };
}
