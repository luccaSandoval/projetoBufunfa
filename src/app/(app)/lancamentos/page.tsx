import type { Metadata } from "next";
import { ListOrdered, Plus } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Lançamentos" };

export default function LancamentosPage() {
  return (
    <>
      <PageHeader
        title="Lançamentos"
        description="A conta geral: tudo o que você gastou, em qualquer cartão, Pix, débito ou dinheiro."
        actions={
          <Button disabled>
            <Plus aria-hidden /> Novo lançamento
          </Button>
        }
      />
      <EmptyState
        icon={ListOrdered}
        title="Nenhum lançamento ainda"
        description="Assim que o banco de dados estiver conectado, você poderá lançar gastos à vista ou parcelados por aqui."
      />
    </>
  );
}
