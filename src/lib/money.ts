/**
 * Valores monetários são guardados em CENTAVOS (inteiros) em todo o app
 * para evitar erros de arredondamento de ponto flutuante.
 */

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

/** 4590 → "R$ 45,90" */
export function formatBRL(cents: number): string {
  return brl.format(cents / 100);
}

/**
 * Converte texto em formato brasileiro para centavos.
 * Aceita "1.234,56", "1234,56", "-45,90", "R$ 45,90", "45.90" e "45".
 * Retorna null se não for um número válido.
 */
export function parseBRLToCents(input: string): number | null {
  let s = input.trim().replace(/R\$\s?/i, "").replace(/\s/g, "");
  if (!s) return null;

  let negative = false;
  if (s.startsWith("-") || s.startsWith("−")) {
    negative = true;
    s = s.slice(1);
  } else if (s.endsWith("-")) {
    negative = true;
    s = s.slice(0, -1);
  }

  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");

  if (lastComma > lastDot) {
    // Formato BR: ponto é milhar, vírgula é decimal
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (lastDot > lastComma && lastComma !== -1) {
    // Formato US: vírgula é milhar
    s = s.replace(/,/g, "");
  } else if (lastDot !== -1 && lastComma === -1) {
    // Só ponto: se tiver exatamente 3 dígitos depois, é milhar ("1.234")
    const decimals = s.length - lastDot - 1;
    if (decimals === 3 && s.split(".").length >= 2) s = s.replace(/\./g, "");
  }

  if (!/^\d+(\.\d+)?$/.test(s)) return null;

  const cents = Math.round(parseFloat(s) * 100);
  return negative ? -cents : cents;
}
