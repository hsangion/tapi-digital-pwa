// Service worker do Método T.A.P.I.
// - Arquivos estáticos do Next (/_next/static, ícones): cache primeiro.
// - Telas: rede primeiro; sem conexão, abre a última versão vista ou /offline.
// - Ao sair da conta, apaga as telas guardadas no aparelho.

const VERSAO = "v1";
const CACHE_ESTATICO = `tapi-estatico-${VERSAO}`;
const CACHE_TELAS = `tapi-telas-${VERSAO}`;
const PRE_CACHE = ["/offline", "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_TELAS).then((cache) => cache.addAll(PRE_CACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((nomes) =>
        Promise.all(
          nomes
            .filter((nome) => nome.startsWith("tapi-") && ![CACHE_ESTATICO, CACHE_TELAS].includes(nome))
            .map((nome) => caches.delete(nome)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.method === "POST" && url.pathname === "/auth/sair") {
    event.waitUntil(caches.delete(CACHE_TELAS));
    return;
  }
  if (request.method !== "GET") return;
  if (url.pathname.startsWith("/auth/")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request).then(
        (emCache) =>
          emCache ||
          fetch(request).then((resposta) => {
            if (resposta.ok) {
              const copia = resposta.clone();
              caches.open(CACHE_ESTATICO).then((cache) => cache.put(request, copia));
            }
            return resposta;
          }),
      ),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((resposta) => {
          if (resposta.ok && !resposta.redirected) {
            const copia = resposta.clone();
            caches.open(CACHE_TELAS).then((cache) => cache.put(request, copia));
          }
          return resposta;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("/offline"))),
    );
  }
});
