import type { Metadata } from "next";
import { FileUp } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";

export const metadata: Metadata = { title: "Importar fatura" };

export default function ImportarPage() {
  return (
    <>
      <PageHeader title="Importar fatura" description="PDF, CSV ou OFX. O arquivo não fica guardado: só os itens." />
      <EmptyState
        icon={FileUp}
        title="Em construção"
        description="O upload de faturas chega nas próximas etapas."
      />
    </>
  );
}
