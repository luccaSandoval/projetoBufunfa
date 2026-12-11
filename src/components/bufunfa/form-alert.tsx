import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  error: { icon: CircleAlert, className: "border-destructive/30 bg-destructive/10 text-destructive" },
  success: { icon: CircleCheck, className: "border-primary/30 bg-accent text-accent-foreground" },
  info: { icon: Info, className: "border-border bg-muted text-foreground" },
} as const;

export function FormAlert({ variant = "error", className: extra, children }: { variant?: keyof typeof VARIANTS; className?: string; children: React.ReactNode }) {
  const { icon: Icon, className } = VARIANTS[variant];
  return (
    <div role={variant === "error" ? "alert" : "status"} className={cn("flex gap-2.5 rounded-xl border px-4 py-3 text-sm", className, extra)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
