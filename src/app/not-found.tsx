import type { Metadata } from "next";
import Link from "next/link";
import { LogoFull } from "@/components/bufunfa/logo";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Página não encontrada" };

/** 404 para endereços que não existem (fora da área logada). */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-12 text-center">
      <LogoFull size={140} className="mb-6" />
      <p className="text-sm font-medium text-primary">Erro 404</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Essa página não existe</h1>
      <p className="mt-2 text-muted-foreground">O endereço pode estar errado ou a página foi removida. Sua bufunfa está a salvo.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/resumo" className={buttonVariants({ className: "rounded-full px-4" })}>
          Ir para o Resumo
        </Link>
        <Link href="/" className={buttonVariants({ variant: "ghost", className: "rounded-full px-4" })}>
          Página inicial
        </Link>
      </div>
    </main>
  );
}
