import Link from "next/link";
import { SystemState } from "@/components/bufunfa/system-state";
import { buttonVariants } from "@/components/ui/button";

/** 404 dentro do app (ex.: lançamento, cartão ou categoria que não existe mais), com o menu na tela. */
export default function AppNotFound() {
  return (
    <SystemState
      code="404"
      title="Essa página sumiu igual bufunfa no fim do mês"
      description="O endereço pode estar errado, a página mudou de lugar ou o item foi excluído."
      actions={
        <Link href="/resumo" className={buttonVariants({ size: "xl", className: "sm:w-auto" })}>
          Voltar pro resumo
        </Link>
      }
    />
  );
}
