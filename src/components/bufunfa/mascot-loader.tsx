import Image from "next/image";
import { cn } from "@/lib/utils";

type Props = {
  /** Texto embaixo do mascote (também é o que o leitor de tela anuncia). */
  label?: string;
  /**
   * "overlay": por cima da página (troca de tela); "page": ocupando a área da tela;
   * "inline": dentro de um bloco (ex.: lendo arquivo).
   */
  variant?: "overlay" | "page" | "inline";
  className?: string;
};

/**
 * Carregando com o mascote: ele pula, a sombra acompanha e três pontinhos piscam.
 * Com "reduzir movimento" ligado no aparelho, ele não pula: só "respira" devagar.
 */
export function MascotLoader({ label = "Carregando", variant = "page", className }: Props) {
  const page = variant !== "inline";
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center text-center",
        variant === "page" && "min-h-[60dvh]",
        variant === "inline" && "py-6",
        className,
      )}
    >
      <div className={cn("relative flex flex-col items-center", page ? "w-36" : "w-24")}>
        <Image
          src="/brand/mascote.png"
          alt=""
          width={256}
          height={180}
          priority={page}
          className="mascot-bounce h-auto w-full select-none"
          draggable={false}
        />
        <span aria-hidden className={cn("mascot-shadow mt-1 block rounded-full bg-foreground/15", page ? "h-2.5 w-24" : "h-2 w-16")} />
      </div>
      <p className={cn("mt-4 font-medium text-muted-foreground", page ? "text-sm" : "text-xs")}>
        {label}
        <span aria-hidden className="mascot-dots ml-0.5 inline-flex">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </p>
    </div>
  );
}
