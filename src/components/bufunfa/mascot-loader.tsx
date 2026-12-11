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
 * Carregando com o mascote: ele pula, a sombra acompanha e uma barrinha corre embaixo.
 * Com "reduzir movimento" ligado no aparelho, ele não pula: só "respira" devagar.
 */
export function MascotLoader({ label = "Contando as moedinhas…", variant = "page", className }: Props) {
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
      <div className={cn("relative flex flex-col items-center", page ? "w-32" : "w-20")}>
        <Image
          src="/brand/mascote.png"
          alt=""
          width={256}
          height={180}
          priority={page}
          className="mascot-bounce h-auto w-full select-none"
          draggable={false}
        />
        <span aria-hidden className={cn("mascot-shadow mt-1 block rounded-full bg-foreground/15", page ? "h-2.5 w-20" : "h-2 w-14")} />
      </div>
      <p className={cn("mt-4 font-semibold", page ? "text-[15px]" : "text-sm")}>{label}</p>
      <span aria-hidden className={cn("mt-3 block h-1.5 overflow-hidden rounded-full bg-muted", page ? "w-32" : "w-24")}>
        <span className="loader-bar block h-full w-2/5 rounded-full bg-primary" />
      </span>
    </div>
  );
}
