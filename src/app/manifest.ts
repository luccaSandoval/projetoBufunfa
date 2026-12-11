import type { MetadataRoute } from "next";

/** Manifesto do PWA: permite instalar o Bufunfa na tela inicial do celular ou no computador. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Bufunfa",
    short_name: "Bufunfa",
    description: "Controle a fatura do cartão sem drama. Sua bufunfa sob controle.",
    lang: "pt-BR",
    start_url: "/resumo",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F6F7F5",
    theme_color: "#047857",
    categories: ["finance"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // "Compartilhar > Bufunfa" (Android, com o app instalado): o arquivo vai para o Importar.
    // Quem recebe é o service worker (public/sw.js), que guarda o arquivo só no aparelho.
    share_target: {
      action: "/compartilhar",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        files: [
          {
            name: "fatura",
            accept: ["application/pdf", ".pdf", "text/csv", ".csv", "text/plain", ".txt", "application/x-ofx", "application/ofx", ".ofx", ".qfx"],
          },
        ],
      },
    },
    // Atalhos ao segurar o ícone do app
    shortcuts: [
      { name: "Novo lançamento", url: "/lancamentos/novo", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Importar fatura", url: "/importar", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Lançamentos", url: "/lancamentos", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
