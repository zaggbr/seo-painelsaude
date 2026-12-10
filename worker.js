// worker.js — seo-painelsaude-proxy (catch-all)
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // ── /perguntas/ (Astro estático) → Pages, com cache na borda ──
    // Sem UTMs na chave do cache: o HTML é o mesmo para qualquer campanha.
    if (path === "/perguntas" ||
        path.startsWith("/perguntas/") ||
        path.startsWith("/sitemap-perguntas") ||
        path.startsWith("/img/perguntas/") ||
        path.startsWith("/img/cursos/")) {
      const target = new URL(`https://seo-painelsaude.pages.dev${path}`);
      for (const [k, v] of url.searchParams) {
        if (!k.startsWith("utm_")) target.searchParams.append(k, v);
      }
      const ehImagem = path.startsWith("/img/");
      const response = await fetch(target.toString(), {
        method: request.method,
        headers: request.headers,
        redirect: "manual",
        cf: (request.method === "GET" || request.method === "HEAD")
          ? { cacheEverything: true, cacheTtlByStatus: { "200-299": ehImagem ? 604800 : 600, "404": 60, "500-599": 0 } }
          : undefined
      });
      const headers = new Headers(response.headers);
      // Redirect do Pages (/perguntas/x → /perguntas/x/): devolve as UTMs originais
      const loc = headers.get("location");
      if (loc && loc.startsWith("/") && !loc.includes("?") && url.search) {
        headers.set("location", loc + url.search);
      }
      return new Response(response.body, {
        status: response.status,
        headers
      });
    }

    // ── Silos Astro + assets + sitemaps + home → seo-painelsaude ──
    if (path === "/" ||
        path.startsWith("/planos") ||
        path.startsWith("/simuladores") ||
        path === "/responde" ||
        path.startsWith("/responde/") ||
        path.startsWith("/_astro") ||
        path.startsWith("/sitemap-planos") ||
        path.startsWith("/sitemap-simuladores") ||
        path.startsWith("/sitemap-responde") ||
        path.startsWith("/sitemap-index")) {
      const targetURL = `https://seo-painelsaude.pages.dev${path}${url.search}`;
      const response = await fetch(targetURL, {
        method: request.method,
        headers: request.headers
      });
      return new Response(response.body, {
        status: response.status,
        headers: response.headers
      });
    }

    // ── Tudo o resto → WordPress ──
    const newRequest = new Request(request.url, request);
    return fetch(newRequest);
  }
};
export {
  worker_default as default
};
