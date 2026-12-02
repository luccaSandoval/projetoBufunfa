import type { Metadata } from "next";
import { PageHeader } from "@/components/bufunfa/page-header";
import { CardForm } from "../card-form";

export const metadata: Metadata = { title: "Novo cartão" };

export default function NovoCartaoPage() {
  return (
    <>
      <PageHeader title="Novo cartão" description="Fechamento e vencimento ajudam a colocar cada compra na fatura certa." />
      <CardForm />
    </>
  );
}
