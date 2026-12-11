import type { ReactNode } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

type Props = {
  /** Número grande atrás do mascote (ex.: "404"). Sem ele, o mascote fica num círculo. */
  code?: string;
  title: string;
  description: string;
  actions: ReactNode;
  className?: string;
};

/** Páginas do sistema (404 e erro): mascote, título, explicação e ações. */
export function SystemState({ code, title, description, actions, className }: Props) {
  return (
    <div className={cn("mx-auto flex w-full max-w-md flex-col items-center px-4 py-10 text-center", className)}>
      {code ? (
        <div className="relative mb-6 flex h-40 items-center justify-center" aria-hidden>
          <span className="valor text-[128px] leading-none font-black tracking-tighter text-[#D1FAE5] select-none dark:text-[#1F5A43]">{code}</span>
          <Image src="/brand/mascote.png" alt="" width={256} height={180} className="absolute h-auto w-28 select-none" draggable={false} priority />
        </div>
      ) : (
        <span className="mb-6 flex size-32 items-center justify-center rounded-full bg-accent" aria-hidden>
          <Image src="/brand/mascote.png" alt="" width={256} height={180} className="h-auto w-24 select-none" draggable={false} priority />
        </span>
      )}
      <h1 className="text-[22px] font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">{description}</p>
      <div className="mt-7 flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:justify-center">{actions}</div>
    </div>
  );
}
