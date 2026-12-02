"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

/** Erro inesperado numa tela do app: mantém o menu e deixa tentar de novo. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const offline = typeof navigator !== "undefined" && !navigator.onLine;

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center">
      <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
        <TriangleAlert className="size-7" aria-hidden />
      </span>
      <h2 className="text-base font-semibold">{offline ? "Sem conexão com a internet" : "Algo deu errado nesta tela"}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {offline
          ? "Confira sua conexão e tente de novo."
          : "Não conseguimos carregar agora. Seus dados estão salvos; tente de novo em instantes."}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button onClick={() => retry()} className="rounded-full px-4">
          <RotateCw aria-hidden /> Tentar de novo
        </Button>
        <Link href="/resumo" className={buttonVariants({ variant: "ghost", className: "rounded-full px-4" })}>
          Ir para o Resumo
        </Link>
      </div>
    </div>
  );
}
