import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  error: { icon: CircleAlert, className: "border-destructive/30 bg-destructive/10 text-destructive" },
  success: { icon: CircleCheck, className: "border-primary/30 bg-primary/10 text-primary" },
  info: { icon: Info, className: "border-border bg-muted text-foreground" },
} as const;

export function FormAlert({ variant = "error", children }: { variant?: keyof typeof VARIANTS; children: React.ReactNode }) {
  const { icon: Icon, className } = VARIANTS[variant];
  return (
    <div role={variant === "error" ? "alert" : "status"} className={cn("flex gap-2 rounded-lg border px-3 py-2.5 text-sm", className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
