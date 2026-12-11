import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { Logo } from "@/components/bufunfa/logo";
import { BottomNav, MobileHeader, SidebarNav } from "@/components/bufunfa/app-nav";
import { NavigationOverlay } from "@/components/bufunfa/navigation-overlay";
import { UserMenu } from "@/components/bufunfa/user-menu";
import { buttonVariants } from "@/components/ui/button";
import { getDisplayName } from "@/lib/data/queries";
import { getCurrentUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // O proxy já redireciona; esta checagem garante a proteção no servidor.
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const name = await getDisplayName();
  const account = { name, email: user.email };

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col gap-6 border-r border-sidebar-border bg-sidebar px-4 py-6 md:flex">
        <Logo className="px-2" />
        <Link href="/lancamentos/novo" className={buttonVariants({ size: "lg", className: "w-full font-semibold" })}>
          <Plus className="size-5" aria-hidden /> Novo lançamento
        </Link>
        <SidebarNav />
        <div className="mt-auto">
          <UserMenu name={name} email={user.email} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader user={account} />
        <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-2 pb-32 md:px-8 md:pt-8 md:pb-12">{children}</main>
      </div>

      <BottomNav user={account} />
      {/* mascote por cima da página enquanto a próxima tela carrega */}
      <Suspense fallback={null}>
        <NavigationOverlay />
      </Suspense>
    </div>
  );
}
