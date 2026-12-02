import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { buttonVariants } from "@/components/ui/button";

/** 404 dentro do app (ex.: lançamento, cartão ou categoria que não existe mais), com o menu na tela. */
export default function AppNotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Não encontramos isso por aqui"
      description="Pode ter sido excluído ou o endereço está errado."
      action={
        <Link href="/resumo" className={buttonVariants({ className: "rounded-full px-4" })}>
          Voltar para o Resumo
        </Link>
      }
    />
  );
}
