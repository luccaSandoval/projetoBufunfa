import type { Metadata } from "next";
import Link from "next/link";
import { FileUp, ReceiptText } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Faturas" };

export default function FaturasPage() {
  return (
    <>
      <PageHeader title="Faturas" description="Todas as faturas que você já importou." />
      <EmptyState
        icon={ReceiptText}
        title="Nenhuma fatura por aqui"
        description="Sua gaveta de faturas está vazia. Bora colocar a primeira?"
        action={
          <Link href="/importar" className={buttonVariants()}>
            <FileUp aria-hidden /> Importar fatura
          </Link>
        }
      />
    </>
  );
}
