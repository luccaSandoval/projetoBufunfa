import { createElement } from "react";
import { categoryIcon } from "@/lib/category-icons";
import { cn } from "@/lib/utils";

type Props = { name?: string | null; color?: string | null; icon?: string | null; className?: string };

/** Ícone de categoria pelo nome salvo no banco (componente estático do Lucide). */
function CategoryGlyph({ icon, className }: { icon?: string | null; className?: string }) {
  return createElement(categoryIcon(icon), { className, "aria-hidden": true });
}

/** Ícone colorido da categoria + nome. */
export function CategoryBadge({ name, color, icon, className }: Props) {
  const c = color ?? "#64748b";
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", className)}>
      <span className="flex size-5 items-center justify-center rounded-md" style={{ backgroundColor: `${c}22`, color: c }}>
        <CategoryGlyph icon={icon} className="size-3" />
      </span>
      {name ?? "Sem categoria"}
    </span>
  );
}

/** Só o ícone, maior, para listas. */
export function CategoryIcon({ color, icon, className }: Omit<Props, "name">) {
  const c = color ?? "#64748b";
  return (
    <span
      className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", className)}
      style={{ backgroundColor: `${c}22`, color: c }}
    >
      <CategoryGlyph icon={icon} className="size-4" />
    </span>
  );
}
