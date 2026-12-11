import { cn } from "@/lib/utils";

/** Avatar com a inicial do nome (ou do e-mail). */
export function UserAvatar({ name, email, className }: { name: string | null; email?: string | null; className?: string }) {
  const initial = (name?.trim() || email?.trim() || "?").charAt(0).toUpperCase();
  return (
    <span
      aria-hidden
      className={cn("flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground", className)}
    >
      {initial}
    </span>
  );
}
