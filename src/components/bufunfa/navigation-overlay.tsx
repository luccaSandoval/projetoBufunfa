"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { MascotLoader } from "./mascot-loader";

/** Depois disso, some de qualquer jeito (ex.: a navegação falhou). */
const SAFETY_MS = 20000;

/**
 * Ao trocar de tela, a página atual fica onde está e o mascote aparece por cima até a nova abrir.
 * Escuta cliques em links internos e envios de formulários GET (filtros). Some sozinho quando o
 * endereço muda. Só aparece se a troca demorar um pouquinho (CSS com atraso), para não piscar.
 */
export function NavigationOverlay() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const current = search ? `${pathname}?${search}` : pathname;

  // endereço de onde a navegação saiu; enquanto for o atual, está carregando
  const [pendingFrom, setPendingFrom] = useState<string | null>(null);
  const [lastUrl, setLastUrl] = useState(current);
  if (lastUrl !== current) {
    setLastUrl(current);
    setPendingFrom(null);
  }

  useEffect(() => {
    const here = () => window.location.pathname + window.location.search;

    function onClick(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname + url.search === here()) return; // mesma página (ou só #âncora)
      setPendingFrom(here());
    }

    function onSubmit(e: SubmitEvent) {
      const form = e.target as HTMLFormElement;
      // só os filtros (GET); formulários que salvam têm o próprio "Salvando..."
      if ((form.getAttribute("method") ?? "get").toLowerCase() !== "get") return;
      if (new URL(form.action, window.location.href).origin !== window.location.origin) return;
      setPendingFrom(here());
    }

    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, []);

  useEffect(() => {
    if (!pendingFrom) return;
    const timer = setTimeout(() => setPendingFrom(null), SAFETY_MS);
    return () => clearTimeout(timer);
  }, [pendingFrom]);

  if (!pendingFrom || pendingFrom !== current) return null;

  return (
    <div className="nav-overlay fixed inset-0 z-[60] grid place-items-center bg-background/60 backdrop-blur-[2px]" aria-busy="true">
      <div className="rounded-3xl bg-background/80 px-8 py-6 shadow-xl ring-1 ring-foreground/10">
        <MascotLoader variant="overlay" />
      </div>
    </div>
  );
}
