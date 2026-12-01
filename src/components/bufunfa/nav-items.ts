import {
  CreditCard,
  FileUp,
  LayoutDashboard,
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
  { href: "/faturas", label: "Faturas", icon: ReceiptText },
  { href: "/importar", label: "Importar", icon: FileUp },
  { href: "/cartoes", label: "Cartões", icon: CreditCard },
  { href: "/categorias", label: "Categorias", icon: Tags },
];
