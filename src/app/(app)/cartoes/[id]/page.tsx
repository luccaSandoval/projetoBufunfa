import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { getCard } from "@/lib/data/queries";
import { setCardArchived } from "@/lib/actions/cards";
import { CardForm } from "../card-form";
import { DeleteCardButton } from "./delete-card-button";

export const metadata: Metadata = { title: "Editar cartão" };

export default async function EditarCartaoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const card = await getCard(id);
  if (!card) notFound();

  return (
    <>
      <PageHeader title="Editar cartão" description={card.name} />
      <CardForm card={card} />

      <Separator className="my-8 max-w-lg" />
      <section className="grid max-w-lg gap-3">
        <h2 className="text-sm font-semibold">Mais opções</h2>
        <form action={setCardArchived.bind(null, card.id, !card.archived_at)}>
          <Button type="submit" variant="outline" className="h-10 w-full justify-start">
            {card.archived_at ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
            {card.archived_at ? "Reativar cartão" : "Arquivar cartão (some das opções, mantém o histórico)"}
          </Button>
        </form>
        <DeleteCardButton cardId={card.id} />
      </section>
    </>
  );
}
