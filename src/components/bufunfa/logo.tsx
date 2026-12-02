import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Mascote + nome, para cabeçalhos e menus. */
export function Logo({ className, href = "/resumo" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2 font-semibold tracking-tight", className)}>
      <Image src="/brand/mascote.png" alt="" width={46} height={32} className="h-8 w-auto" priority />
      <span className="text-lg">Bufunfa</span>
    </Link>
  );
}

/** Logo completo (mascote com o nome embaixo), para a página inicial e o login. */
export function LogoFull({ className, href = "/", size = 160 }: { className?: string; href?: string; size?: number }) {
  return (
    <Link href={href} className={cn("inline-block", className)}>
      <Image src="/brand/logo.png" alt="Bufunfa" width={640} height={605} style={{ width: size, height: "auto" }} priority />
    </Link>
  );
}
