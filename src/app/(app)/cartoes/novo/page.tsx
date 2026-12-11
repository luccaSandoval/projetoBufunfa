import type { Metadata } from "next";
import { SubHeader } from "@/components/bufunfa/page-header";
import { CardForm } from "../card-form";

export const metadata: Metadata = { title: "Novo cartão" };

export default function NovoCartaoPage() {
  return (
    <>
      <div className="mx-auto max-w-2xl">
        <SubHeader kind="close" backHref="/cartoes" title="Novo cartão" />
      </div>
      <CardForm />
    </>
  );
}
