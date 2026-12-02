/**
 * Divide um valor total (centavos) em N parcelas inteiras.
 * Os centavos que sobram vão para a 1ª parcela (como fazem os bancos).
 * splitAmount(10000, 3) → [3334, 3333, 3333]
 */
export function splitAmount(totalCents: number, count: number): number[] {
  if (count < 1) throw new Error("count deve ser >= 1");
  const base = Math.floor(totalCents / count);
  const remainder = totalCents - base * count;
  return Array.from({ length: count }, (_, i) => (i === 0 ? base + remainder : base));
}

export const MAX_INSTALLMENTS = 72;
