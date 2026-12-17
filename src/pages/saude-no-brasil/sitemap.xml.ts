import type { APIRoute } from 'astro';
import itens from '../../data/saude-no-brasil.json';

// Só URLs servidas pelo Astro (sob /saude-no-brasil/). As do WordPress já estão no sitemap
// do Rank Math, e as de meu.painelsaude.com.br no sitemap daquele domínio.
const BASE = 'https://painelsaude.com.br';
const HUB_LASTMOD = '2026-12-17';

export const GET: APIRoute = () => {
  const extras = itens
    .filter((i) => i.publicado === true && i.url.startsWith(`${BASE}/saude-no-brasil/`))
    .map((i) => `<url><loc>${i.url}</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>`);

  const urls = [
    `<url><loc>${BASE}/saude-no-brasil/</loc><lastmod>${HUB_LASTMOD}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`,
    ...extras,
  ].join('\n  ');

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  ${urls}\n</urlset>`,
    { headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600' } }
  );
};
