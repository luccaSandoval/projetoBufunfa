import { createElement, type CSSProperties } from "react";
import { categoryIcon } from "@/lib/category-icons";
import { cn } from "@/lib/utils";

type Props = { name?: string | null; color?: string | null; icon?: string | null; className?: string };

const FALLBACK = "#64748b";

/** Variável --cat usada pela utilidade .cat-chip (fundo e texto legíveis nos dois modos). */
export function catStyle(color?: string | null): CSSProperties {
  return { "--cat": color ?? FALLBACK } as CSSProperties;
}

/** Ícone de categoria pelo nome salvo no banco (componente estático do Lucide). */
export function CategoryGlyph({ icon, className }: { icon?: string | null; className?: string }) {
  return createElement(categoryIcon(icon), { className, "aria-hidden": true });
}

/** Chip da categoria: ícone + nome, na cor da categoria. */
export function CategoryBadge({ name, color, icon, className }: Props) {
  return (
    <span
      className={cn("cat-chip inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", className)}
      style={catStyle(color)}
    >
      <CategoryGlyph icon={icon} className="size-3.5 shrink-0" />
      <span className="truncate">{name ?? "Sem categoria"}</span>
    </span>
  );
}

/** Só o ícone, num quadrado na cor da categoria, para listas. */
export function CategoryIcon({ color, icon, className }: Omit<Props, "name">) {
  return (
    <span className={cn("cat-chip flex size-10 shrink-0 items-center justify-center rounded-xl", className)} style={catStyle(color)}>
      <CategoryGlyph icon={icon} className="size-[18px]" />
    </span>
  );
}
