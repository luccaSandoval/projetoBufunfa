"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCw } from "lucide-react";
import { SystemState } from "@/components/bufunfa/system-state";
import { Button, buttonVariants } from "@/components/ui/button";

/** Erro inesperado numa tela do app: mantém o menu e deixa tentar de novo. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const offline = typeof navigator !== "undefined" && !navigator.onLine;

  return (
    <SystemState
      title={offline ? "Sem conexão com a internet" : "Algo deu errado por aqui."}
      description={
        offline ? "Confira sua conexão e tente de novo." : "Não conseguimos carregar agora. Seus dados estão salvos; tente de novo em instantes."
      }
      actions={
        <>
          <Button onClick={() => retry()} size="xl" className="sm:w-auto">
            <RotateCw aria-hidden /> Tentar de novo
          </Button>
          <Link href="/resumo" className={buttonVariants({ variant: "outline", size: "lg", className: "h-14" })}>
            Voltar pro resumo
          </Link>
        </>
      }
    />
  );
}
