import type { Metadata } from "next";
import Link from "next/link";
import { Archive, CreditCard, Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/bufunfa/page-header";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { getCards } from "@/lib/data/queries";
import type { Card } from "@/lib/types";

export const metadata: Metadata = { title: "Cartões" };

function CardRow({ card }: { card: Card }) {
  return (
    <li>
      <Link href={`/cartoes/${card.id}`} className="flex min-h-20 items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/60">
        {/* miniatura do cartão */}
        <span
          aria-hidden
          className="relative flex h-[42px] w-16 shrink-0 items-end justify-end overflow-hidden rounded-lg p-1.5 text-[9px] font-semibold text-white/90"
          style={{ background: `linear-gradient(135deg, ${card.color}, color-mix(in oklab, ${card.color} 60%, black))` }}
        >
          <span className="absolute top-2 left-2 h-2 w-3 rounded-[3px] bg-white/45" />
          {card.last4 && <span className="valor">{card.last4}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[15px] font-semibold">{card.name}</span>
            {card.archived_at && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                <Archive className="size-3" aria-hidden /> arquivado
              </span>
            )}
          </span>
          <span className="block truncate text-[13px] text-muted-foreground">
            Fecha dia {card.closing_day} · vence dia {card.due_day}
            {card.bank && ` · ${card.bank}`}
          </span>
        </span>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground" aria-hidden>
          <Pencil className="size-5" />
        </span>
        <span className="sr-only">Editar {card.name}</span>
      </Link>
    </li>
  );
}

export default async function CartoesPage() {
  const cards = await getCards({ includeArchived: true });
  const active = cards.filter((c) => !c.archived_at);
  const archived = cards.filter((c) => c.archived_at);

  return (
    <>
      <PageHeader title="Cartões" description="Seus cartões, com fechamento e vencimento." />
      {cards.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="Nenhum cartão cadastrado"
          description="Cadastre seus cartões para lançar compras no crédito e organizar as faturas de cada um."
          action={
            <Link href="/cartoes/novo" className={buttonVariants({ size: "lg" })}>
              <Plus aria-hidden /> Adicionar cartão
            </Link>
          }
        />
      ) : (
        <div className="mx-auto grid w-full max-w-2xl gap-5">
          {active.length > 0 && <ul className="divide-y overflow-hidden rounded-2xl border bg-card">{active.map((c) => <CardRow key={c.id} card={c} />)}</ul>}
          <Link
            href="/cartoes/novo"
            className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-[15px] font-semibold text-primary transition-colors hover:bg-accent"
          >
            <Plus className="size-5" aria-hidden /> Adicionar cartão
          </Link>
          {archived.length > 0 && (
            <section>
              <h2 className="mb-2 px-1 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">Arquivados</h2>
              <ul className="divide-y overflow-hidden rounded-2xl border bg-card opacity-80">
                {archived.map((c) => (
                  <CardRow key={c.id} card={c} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
