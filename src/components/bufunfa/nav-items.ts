import {
  CreditCard,
  FileUp,
  LayoutDashboard,
  ListOrdered,
  ReceiptText,
  Tags,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/resumo", label: "Resumo", icon: LayoutDashboard },
  { href: "/lancamentos", label: "Lançamentos", icon: ListOrdered },
  { href: "/faturas", label: "Faturas", icon: ReceiptText },
  { href: "/importar", label: "Importar", icon: FileUp },
  { href: "/cartoes", label: "Cartões", icon: CreditCard },
  { href: "/categorias", label: "Categorias", icon: Tags },
];
