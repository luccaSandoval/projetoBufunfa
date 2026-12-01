import Link from "next/link";
import { Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className, href = "/resumo" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2 font-semibold tracking-tight", className)}>
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Wallet className="size-4" aria-hidden />
      </span>
      <span className="text-lg">Bufunfa</span>
    </Link>
  );
}
