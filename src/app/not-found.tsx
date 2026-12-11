import type { Metadata } from "next";
import Link from "next/link";
import { SystemState } from "@/components/bufunfa/system-state";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Página não encontrada" };

/** 404 para endereços que não existem (fora da área logada). */
export default function NotFound() {
  return (
    <main className="flex flex-1 items-center">
      <SystemState
        code="404"
        title="Essa página sumiu igual bufunfa no fim do mês"
        description="O endereço pode estar errado ou a página mudou de lugar."
        actions={
          <Link href="/resumo" className={buttonVariants({ size: "xl", className: "sm:w-auto" })}>
            Voltar pro resumo
          </Link>
        }
      />
    </main>
  );
}
