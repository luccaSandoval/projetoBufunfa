import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore } from "lucide-react";
import { SubHeader } from "@/components/bufunfa/page-header";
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
      <div className="mx-auto max-w-2xl">
        <SubHeader kind="close" backHref="/cartoes" overline={card.name} title="Editar cartão" />
      </div>
      <CardForm card={card} />

      <Separator className="mx-auto my-8 max-w-2xl" />
      <section className="mx-auto grid max-w-2xl gap-3">
        <h2 className="text-lg font-semibold">Mais opções</h2>
        <form action={setCardArchived.bind(null, card.id, !card.archived_at)}>
          <Button type="submit" variant="outline" size="lg" className="w-full justify-start">
            {card.archived_at ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
            {card.archived_at ? "Reativar cartão" : "Arquivar cartão (some das opções, mantém o histórico)"}
          </Button>
        </form>
        <DeleteCardButton cardId={card.id} />
      </section>
    </>
  );
}
