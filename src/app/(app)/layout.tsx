import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Logo } from "@/components/bufunfa/logo";
import { BottomNav, SidebarNav } from "@/components/bufunfa/app-nav";
import { NavigationOverlay } from "@/components/bufunfa/navigation-overlay";
import { UserMenu } from "@/components/bufunfa/user-menu";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // O proxy já redireciona; esta checagem garante a proteção no servidor.
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  const name = profile?.display_name ?? null;

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r px-4 py-5 md:flex">
        <Logo />
        <SidebarNav />
        <div className="mt-auto">
          <UserMenu name={name} email={user.email} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur md:hidden">
          <Logo />
          <UserMenu name={name} email={user.email} compact />
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10">{children}</main>
      </div>

      <BottomNav />
      {/* mascote por cima da página enquanto a próxima tela carrega */}
      <Suspense fallback={null}>
        <NavigationOverlay />
      </Suspense>
    </div>
  );
}
