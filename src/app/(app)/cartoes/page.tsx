import type { Metadata } from "next";
import Link from "next/link";
import { Archive, CreditCard, Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { getCards } from "@/lib/data/queries";
import type { Card } from "@/lib/types";

export const metadata: Metadata = { title: "Cartões" };

function CardTile({ card }: { card: Card }) {
  return (
    <Link
      href={`/cartoes/${card.id}`}
      className="group relative flex flex-col justify-between overflow-hidden rounded-xl p-4 text-white shadow-sm transition hover:shadow-md"
      style={{ backgroundColor: card.color }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{card.name}</p>
          {card.bank && <p className="truncate text-xs text-white/80">{card.bank}</p>}
        </div>
        <Pencil className="size-4 shrink-0 opacity-70 group-hover:opacity-100" aria-hidden />
      </div>
      <div className="mt-8 flex items-end justify-between text-xs text-white/90">
        <span className="font-mono tracking-widest">{card.last4 ? `•••• ${card.last4}` : "•••• ••••"}</span>
        <span>
          fecha dia {card.closing_day} · vence dia {card.due_day}
        </span>
      </div>
      {card.archived_at && (
        <span className="absolute right-3 top-10 flex items-center gap-1 rounded bg-black/30 px-1.5 py-0.5 text-[10px]">
          <Archive className="size-3" aria-hidden /> arquivado
        </span>
      )}
    </Link>
  );
}

export default async function CartoesPage() {
  const cards = await getCards({ includeArchived: true });
  const active = cards.filter((c) => !c.archived_at);
  const archived = cards.filter((c) => c.archived_at);

  const newButton = (
    <Link href="/cartoes/novo" className={buttonVariants()}>
      <Plus aria-hidden /> Novo cartão
    </Link>
  );

  return (
    <>
      <PageHeader title="Cartões" description="Seus cartões, com fechamento e vencimento." actions={cards.length > 0 && newButton} />
      {cards.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="Nenhum cartão cadastrado"
          description="Cadastre seus cartões para lançar compras no crédito e organizar as faturas de cada um."
          action={newButton}
        />
      ) : (
        <div className="grid gap-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {active.map((c) => (
              <CardTile key={c.id} card={c} />
            ))}
          </div>
          {archived.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-medium text-muted-foreground">Arquivados</h2>
              <div className="grid gap-4 opacity-70 sm:grid-cols-2 lg:grid-cols-3">
                {archived.map((c) => (
                  <CardTile key={c.id} card={c} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}
