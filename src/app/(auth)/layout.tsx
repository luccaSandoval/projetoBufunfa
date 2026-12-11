import Image from "next/image";
import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/bufunfa/logo";
import { AuthTabs } from "./auth-tabs";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center bg-card px-4 pt-10 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:justify-center md:bg-background">
      <div className="w-full max-w-sm md:rounded-3xl md:border md:bg-card md:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-4 flex size-32 items-center justify-center rounded-full bg-accent">
            <Image src="/brand/mascote.png" alt="" width={256} height={180} className="h-auto w-24 select-none" priority draggable={false} />
          </span>
          <Logo href="/" className="[&_img]:hidden [&_span]:text-2xl [&_span]:font-bold" />
          <p className="mt-2 text-[15px] text-muted-foreground">Descubra pra onde foi sua bufunfa, fatura por fatura.</p>
        </div>
        <AuthTabs />
        {children}
        <p className="mt-8 flex items-start gap-2.5 text-[13px] text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          Suas faturas são lidas no próprio aparelho. O arquivo não fica guardado.
        </p>
      </div>
    </div>
  );
}
