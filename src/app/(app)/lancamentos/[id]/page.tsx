import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Copy } from "lucide-react";
import Link from "next/link";
import { SubHeader } from "@/components/bufunfa/page-header";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { getCards, getCategories, getTransaction } from "@/lib/data/queries";
import { duplicateTransaction } from "@/lib/actions/transactions";
import { formatDateBR } from "@/lib/dates";
import { transactionTitle } from "@/lib/types";
import { TransactionForm } from "../transaction-form";
import { DeleteTransaction } from "./delete-transaction";

export const metadata: Metadata = { title: "Editar lançamento" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ duplicado?: string }> };

export default async function EditarLancamentoPage({ params, searchParams }: Props) {
  const [{ id }, { duplicado }] = await Promise.all([params, searchParams]);
  const [tx, categories, allCards] = await Promise.all([getTransaction(id), getCategories(), getCards({ includeArchived: true })]);
  if (!tx) notFound();

  // Cartões ativos + o cartão do lançamento (mesmo se arquivado).
  const cards = allCards.filter((c) => !c.archived_at || c.id === tx.card_id);

  return (
    <>
      <div className="mx-auto max-w-2xl">
        <SubHeader
          kind="close"
          backHref="/lancamentos"
          overline={`${transactionTitle(tx)} · ${formatDateBR(tx.purchase_date)}`}
          title="Editar lançamento"
          actions={
            <Link href="#excluir" className="inline-flex min-h-11 items-center rounded-lg px-3 text-[15px] font-semibold text-destructive hover:bg-destructive/10">
              Excluir
            </Link>
          }
        />
      </div>
      {duplicado && (
        <div className="mx-auto mb-4 max-w-2xl">
          <FormAlert variant="success">Cópia criada! Ajuste o que precisar e salve.</FormAlert>
        </div>
      )}
      <TransactionForm cards={cards} categories={categories} transaction={tx} />

      <Separator className="mx-auto my-8 max-w-2xl" />
      <section id="excluir" className="mx-auto grid max-w-2xl scroll-mt-6 gap-3">
        <h2 className="text-lg font-semibold">Mais ações</h2>
        <form action={duplicateTransaction.bind(null, tx.id)}>
          <Button type="submit" variant="outline" size="lg" className="w-full justify-start">
            <Copy aria-hidden /> Duplicar lançamento
          </Button>
        </form>
        <DeleteTransaction
          id={tx.id}
          installment={tx.installment_group_id ? { number: tx.installment_number ?? 1, total: tx.installment_total ?? 1 } : null}
        />
      </section>
    </>
  );
}
