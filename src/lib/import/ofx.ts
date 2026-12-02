import type { ParseResult } from "./types";
import { detectBank, parseAmountToken, shouldFlipSigns } from "./text";
import { finalizeRows, type RawRow } from "./finalize";
import { finalizeAccountRows } from "./account";

/**
 * OFX (padrão usado por praticamente todos os bancos brasileiros).
 * Funciona com a versão SGML (tags sem fechamento) e com a XML.
 */

function tag(block: string, name: string): string | null {
  const m = block.match(new RegExp(`<${name}>([^<\\r\\n]*)`, "i"));
  return m ? m[1].trim() : null;
}

function ofxDate(value: string | null): string | null {
  const m = value?.match(/^(\d{4})(\d{2})(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

/** `mode: "account"`: extrato de conta (só as saídas viram lançamentos). */
export function parseOfx(content: string, mode: "card" | "account" = "card"): ParseResult {
  const warnings: string[] = [];
  const blocks = content.split(/<STMTTRN>/i).slice(1).map((b) => b.split(/<\/STMTTRN>/i)[0]);
  if (blocks.length === 0) {
    return { items: [], warnings: ["Nenhuma transação encontrada neste OFX."], bank: detectBank(content), statementTotalCents: null, dueDate: null };
  }

  const raw: (RawRow & { negative: boolean })[] = [];
  const seenIds = new Set<string>();
  let repeated = 0;
  for (const b of blocks) {
    const fitid = tag(b, "FITID");
    if (fitid) {
      if (seenIds.has(fitid)) {
        repeated++;
        continue;
      }
      seenIds.add(fitid);
    }
    const date = ofxDate(tag(b, "DTPOSTED")) ?? ofxDate(tag(b, "DTUSER"));
    // OFX usa ponto como decimal ("-45.90"), mas alguns bancos mandam vírgula
    const amount = parseAmountToken((tag(b, "TRNAMT") ?? "").replace(/^\+/, ""));
    const name = decodeEntities(tag(b, "NAME") ?? "");
    const memo = decodeEntities(tag(b, "MEMO") ?? "");
    const description = memo.length > name.length ? memo : name || memo;
    if (!date || !amount || !description) continue;
    raw.push({ date, description, cents: amount.cents, credit: amount.credit, negative: amount.credit });
  }

  if (mode === "account") {
    const items = finalizeAccountRows(
      raw.map((r) => ({ date: r.date, description: r.description, cents: r.cents, outflow: r.negative })),
      warnings,
      null,
    );
    if (repeated) warnings.push(`${repeated} transação(ões) repetida(s) no arquivo ignorada(s).`);
    return { items, warnings, bank: tag(content, "ORG") ?? detectBank(content), statementTotalCents: null, dueDate: null };
  }

  // No OFX de cartão, compra costuma vir negativa (débito na conta do cartão).
  if (shouldFlipSigns(raw.map((r) => r.negative))) for (const r of raw) r.credit = !r.credit;

  const items = finalizeRows(raw, warnings);
  if (repeated) warnings.push(`${repeated} transação(ões) repetida(s) no arquivo ignorada(s).`);

  const balance = content.match(/<LEDGERBAL>[\s\S]*?<BALAMT>([^<\r\n]+)/i);
  const total = balance ? parseAmountToken(balance[1].trim()) : null;
  const due = ofxDate(tag(content, "DTDUE"));

  return {
    items,
    warnings,
    bank: tag(content, "ORG") ?? detectBank(content),
    statementTotalCents: total && total.cents > 0 ? total.cents : null,
    dueDate: due,
  };
}
