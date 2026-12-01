import type { Metadata } from "next";
import { Tags } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";

export const metadata: Metadata = { title: "Categorias" };

export default function CategoriasPage() {
  return (
    <>
      <PageHeader title="Categorias" description="Organize seus gastos do seu jeito." />
      <EmptyState
        icon={Tags}
        title="Em construção"
        description="As categorias padrão chegam junto com o banco de dados."
      />
    </>
  );
}
