import { CalendarClock, ChartPie, CreditCard, List, ReceiptText, Repeat, Tag, Upload, type LucideIcon } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

/** Itens do menu lateral (computador). */
export const NAV_ITEMS: NavItem[] = [
  { href: "/resumo", label: "Resumo", icon: ChartPie },
  { href: "/lancamentos", label: "Lançamentos", icon: List },
  { href: "/faturas", label: "Faturas", icon: ReceiptText },
  { href: "/parcelas", label: "Parcelas futuras", icon: CalendarClock },
  { href: "/assinaturas", label: "Assinaturas", icon: Repeat },
  { href: "/importar", label: "Importar", icon: Upload },
  { href: "/cartoes", label: "Cartões", icon: CreditCard },
  { href: "/categorias", label: "Categorias", icon: Tag },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Telas de formulário: no celular não mostram a barra inferior nem o cabeçalho
 * (têm o próprio cabeçalho com "fechar" e o botão fixo no rodapé).
 */
export function isFormRoute(pathname: string) {
  if (pathname === "/importar") return true;
  if (/^\/(lancamentos|cartoes)\/[^/]+$/.test(pathname)) return true; // novo e editar
  if (/^\/categorias\/[^/]+$/.test(pathname)) return pathname !== "/categorias/regras";
  return false;
}
