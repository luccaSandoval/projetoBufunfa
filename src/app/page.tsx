import Link from "next/link";
import { ChartPie, FileUp, ShieldCheck, Sparkles } from "lucide-react";
import { Logo, LogoFull } from "@/components/bufunfa/logo";
import { buttonVariants } from "@/components/ui/button";

const FEATURES = [
  { icon: FileUp, title: "Sobe a fatura e o extrato", text: "Fatura do cartão ou extrato da conta, em PDF (até com senha), CSV ou OFX." },
  { icon: Sparkles, title: "Aprende com você", text: "Renomeou ou recategorizou? Na próxima já vem certo." },
  { icon: ChartPie, title: "Mostra pra onde foi", text: "Gastos por categoria e as taxas escondidas." },
  { icon: ShieldCheck, title: "Seus dados são seus", text: "O PDF não fica guardado. Só os itens." },
];

export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6">
      <header className="flex items-center justify-between">
        <Logo href="/" />
        <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
          Entrar
        </Link>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center py-12 text-center">
        <LogoFull size={200} className="mb-6" />
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Bufunfa <span className="text-primary">sob controle</span>
        </h1>
        <p className="mt-4 max-w-md text-muted-foreground">
          Suba a fatura do cartão ou o extrato da conta e descubra, sem planilha e sem drama, pra onde foi seu dinheiro.
        </p>
        <Link href="/cadastro" className={buttonVariants({ size: "xl", className: "mt-8 w-auto px-8" })}>
          Começar agora
        </Link>
      </section>

      <section className="grid gap-4 pb-8 sm:grid-cols-2">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex gap-3 rounded-2xl border bg-card p-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Icon className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-semibold">{title}</h2>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
