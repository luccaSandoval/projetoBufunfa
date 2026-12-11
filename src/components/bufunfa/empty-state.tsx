import type { ReactNode } from "react";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  /** Sem ícone, mostra o mascote. */
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/** Estado vazio simpático, reutilizado em todas as telas. */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-2xl border bg-card px-6 py-12 text-center", className)}>
      {Icon ? (
        <span className="mb-5 flex size-24 items-center justify-center rounded-3xl border bg-card text-primary">
          <Icon className="size-10" aria-hidden />
        </span>
      ) : (
        <span className="mb-5 flex size-32 items-center justify-center rounded-full bg-accent">
          <Image src="/brand/mascote.png" alt="" width={256} height={180} className="h-auto w-24 select-none" draggable={false} />
        </span>
      )}
      <h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
      {description && <p className="mt-2 max-w-sm text-[15px] text-muted-foreground">{description}</p>}
      {action && <div className="mt-6 flex w-full max-w-xs flex-col gap-2 sm:max-w-none sm:flex-row sm:justify-center">{action}</div>}
    </div>
  );
}
