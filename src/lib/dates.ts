/**
 * Datas trabalhadas como texto ("YYYY-MM-DD" e "YYYY-MM-01") para evitar
 * surpresas de fuso horário. Mês de referência = 1º dia do mês.
 */

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function parts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d: d || 1 };
}

export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const { y, m, d } = parts(value);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Hoje no fuso de São Paulo, "YYYY-MM-DD". */
export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

/** "Bom dia" / "Boa tarde" / "Boa noite", pela hora de São Paulo. */
export function greetingBR(): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23" }).format(new Date()),
  );
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}

/** "2026-12-15" → "2026-12-01" */
export function monthOf(dateISO: string): string {
  const { y, m } = parts(dateISO);
  return `${y}-${pad(m)}-01`;
}

/** Soma meses a um mês de referência. */
export function addMonths(monthISO: string, n: number): string {
  const { y, m } = parts(monthISO);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}-01`;
}

/** "2026-12" (input type=month) ↔ "2026-12-01" */
export function monthInputToISO(value: string): string | null {
  return /^\d{4}-\d{2}$/.test(value) ? `${value}-01` : null;
}
export function isoToMonthInput(monthISO: string): string {
  return monthISO.slice(0, 7);
}

/**
 * Mês da fatura em que uma compra no crédito cai.
 * A compra entra na fatura que fecha no dia de fechamento igual ou posterior
 * à data da compra; o mês de referência é o mês do VENCIMENTO dessa fatura.
 */
export function creditReferenceMonth(purchaseDateISO: string, closingDay: number, dueDay: number): string {
  const { y, m, d } = parts(purchaseDateISO);
  const closingThisMonth = Math.min(closingDay, daysInMonth(y, m));
  let closingMonth = `${y}-${pad(m)}-01`;
  if (d > closingThisMonth) closingMonth = addMonths(closingMonth, 1);
  // Vencimento no mesmo mês do fechamento se o dia de vencimento vier depois.
  return dueDay > closingDay ? closingMonth : addMonths(closingMonth, 1);
}

/** "2026-12-05" → "05/12/2026" */
export function formatDateBR(dateISO: string): string {
  const { y, m, d } = parts(dateISO);
  return `${pad(d)}/${pad(m)}/${y}`;
}

/** "2026-12-05" → "05/12" */
export function formatDayMonthBR(dateISO: string): string {
  const { m, d } = parts(dateISO);
  return `${pad(d)}/${pad(m)}`;
}

/** "2026-12-01" → "dezembro de 2026" */
export function formatMonthBR(monthISO: string): string {
  const { y, m } = parts(monthISO);
  return `${MONTHS[m - 1]} de ${y}`;
}

/** "2026-12-01" → "dez/26" */
export function formatMonthShortBR(monthISO: string): string {
  const { y, m } = parts(monthISO);
  return `${MONTHS[m - 1].slice(0, 3)}/${String(y).slice(2)}`;
}

/** Datas de fechamento e vencimento da fatura de um mês de referência ("YYYY-MM-01"). */
export function statementDates(monthISO: string, closingDay: number, dueDay: number): { closing: string; due: string } {
  const { y, m } = parts(monthISO);
  const due = `${y}-${pad(m)}-${pad(Math.min(dueDay, daysInMonth(y, m)))}`;
  const closingMonth = dueDay > closingDay ? monthISO : addMonths(monthISO, -1);
  const c = parts(closingMonth);
  const closing = `${c.y}-${pad(c.m)}-${pad(Math.min(closingDay, daysInMonth(c.y, c.m)))}`;
  return { closing, due };
}
