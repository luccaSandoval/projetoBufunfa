/*
 * Service worker do Bufunfa.
 * - Arquivos estáticos (JS/CSS do Next, ícones, fontes) ficam em cache para o app abrir rápido.
 * - Páginas e dados financeiros NUNCA vão para o cache: sempre vêm do servidor.
 * - Sem internet, a navegação mostra a página /offline.html.
 * - Recebe o arquivo do "Compartilhar > Bufunfa" (share_target do manifesto) e abre o Importar.
 */
const VERSION = "v1";
const STATIC_CACHE = `bufunfa-static-${VERSION}`;
const OFFLINE_URL = "/offline.html";
// Arquivo recebido pelo "Compartilhar" do celular: fica só aqui no aparelho até o Importar abrir
const SHARE_CACHE = "bufunfa-share";
const SHARE_KEY = "/__arquivo-compartilhado__";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png", "/brand/mascote.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("bufunfa-") && k !== STATIC_CACHE && k !== SHARE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/brand/") ||
    /\.(?:png|jpg|jpeg|svg|webp|ico|woff2?)$/.test(url.pathname)
  );
}

/** Guarda o arquivo compartilhado (sem enviar a lugar nenhum) e abre o Importar. */
async function receiveSharedFile(request) {
  try {
    const form = await request.formData();
    const file = form.getAll("fatura").find((f) => f && typeof f === "object" && "size" in f);
    if (!file) return Response.redirect("/importar?compartilhado=erro", 303);
    const cache = await caches.open(SHARE_CACHE);
    await cache.put(
      SHARE_KEY,
      new Response(file, {
        headers: {
          "content-type": file.type || "application/octet-stream",
          "x-file-name": encodeURIComponent(file.name || "fatura"),
        },
      }),
    );
    return Response.redirect("/importar?compartilhado=1", 303);
  } catch {
    return Response.redirect("/importar?compartilhado=erro", 303);
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.method === "POST" && url.pathname === "/compartilhar") {
    event.respondWith(receiveSharedFile(request));
    return;
  }
  if (request.method !== "GET") return;

  // Navegação: sempre da rede; sem conexão, a página offline
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  // Estáticos (nomes com hash ou imagens do app): cache primeiro
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
  // O resto (dados do app, Server Actions, Supabase) passa direto pela rede
});
