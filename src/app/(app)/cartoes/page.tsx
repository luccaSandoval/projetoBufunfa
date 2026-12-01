import type { Metadata } from "next";
import { CreditCard } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";

export const metadata: Metadata = { title: "Cartões" };

export default function CartoesPage() {
  return (
    <>
      <PageHeader title="Cartões" description="Seus cartões, com fechamento e vencimento." />
      <EmptyState
        icon={CreditCard}
        title="Nenhum cartão cadastrado"
        description="Cadastre seus cartões para organizar as faturas de cada um."
      />
    </>
  );
}
