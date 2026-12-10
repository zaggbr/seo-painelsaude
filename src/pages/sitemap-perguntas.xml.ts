import type { APIRoute } from 'astro';
import { SILOS, MODO_TESTE, BASE, urlSilo, lastmodSilo, lastmodGeral } from '../lib/perguntas/carregar';

// Central + uma URL por silo. lastmod = data mais recente (revisado/publicado) do JSON.
// Em modo teste, ou sem perguntas, o sitemap sai vazio.
export const GET: APIRoute = () => {
  const urls =
    MODO_TESTE || SILOS.length === 0
      ? []
      : [
          `<url><loc>${BASE}/perguntas/</loc><lastmod>${lastmodGeral()}</lastmod></url>`,
          ...SILOS.map((s) => `<url><loc>${BASE}${urlSilo(s.silo)}</loc><lastmod>${lastmodSilo(s)}</lastmod></url>`),
        ];

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  ${urls.join('\n  ')}\n</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } }
  );
};
