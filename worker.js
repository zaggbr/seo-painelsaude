// worker.js — seo-painelsaude-proxy (catch-all)

// Hub /em-foco/: tira os cards cujo horário de entrada ainda não chegou (data-de, em ms) ou que
// já saíram (data-ate, reagendamento), e a seção marcada com data-so-se-menos-de quando já há
// cards visíveis suficientes. As camadas 7/7/14 são CSS por posição, então se ajustam sozinhas.
function filtrarHub(response) {
  const agora = Date.now();
  let visiveis = 0;
  const filtrada = new HTMLRewriter()
    .on("ol.ef-lista > li[data-de]", {
      element(el) {
        const de = Number(el.getAttribute("data-de"));
        const ate = el.getAttribute("data-ate") ? Number(el.getAttribute("data-ate")) : Infinity;
        if (de > agora || agora >= ate) el.remove();
        else visiveis++;
      },
    })
    .on("[data-so-se-menos-de]", {
      element(el) {
        if (visiveis >= Number(el.getAttribute("data-so-se-menos-de"))) el.remove();
      },
    })
    .transform(response);
  const headers = new Headers(filtrada.headers);
  headers.set("Cache-Control", "public, max-age=60"); // o conteúdo muda com o relógio
  headers.delete("ETag");
  return new Response(filtrada.body, { status: filtrada.status, headers });
}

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
        path === "/em-foco" ||
        path.startsWith("/em-foco/") ||
        path.startsWith("/sitemap-em-foco") ||
        path.startsWith("/_astro") ||
        path.startsWith("/sitemap-planos") ||
        path.startsWith("/sitemap-simuladores") ||
        path.startsWith("/sitemap-responde") ||
        path.startsWith("/sitemap-index")) {
      const origem = (env && env.PAGES_ORIGIN) || "https://seo-painelsaude.pages.dev"; // PAGES_ORIGIN só para teste local
      const targetURL = `${origem}${path}${url.search}`;
      const response = await fetch(targetURL, {
        method: request.method,
        headers: request.headers
      });
      if ((path === "/em-foco/" || path === "/em-foco") && response.ok &&
          (response.headers.get("content-type") || "").includes("text/html")) {
        return filtrarHub(response);
      }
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
