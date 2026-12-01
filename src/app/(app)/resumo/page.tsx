import type { Metadata } from "next";
import Link from "next/link";
import { FileUp, PiggyBank } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Resumo" };

export default function ResumoPage() {
  return (
    <>
      <PageHeader title="Sua bufunfa foi pra onde?" description="O raio-x da fatura do mês." />
      <EmptyState
        icon={PiggyBank}
        title="Nada por aqui ainda"
        description="Importe sua primeira fatura e a gente mostra direitinho pra onde foi cada centavo."
        action={
          <Link href="/importar" className={buttonVariants()}>
            <FileUp aria-hidden /> Importar fatura
          </Link>
        }
      />
    </>
  );
}
