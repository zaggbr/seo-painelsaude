import type { APIRoute } from 'astro';
import { carregarCiclos, temas } from '../lib/em-foco/dados';

export const GET: APIRoute = () => {
  const BASE = 'https://painelsaude.com.br';
  const ciclos = carregarCiclos();
  const ultimo = ciclos[0]?.itens[0]?.data ?? new Date().toISOString().slice(0, 10);
  const urls = [
    `<url><loc>${BASE}/em-foco/</loc><lastmod>${ultimo}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`,
    ...Object.entries(temas).map(([slug, t]: [string, any]) =>
      `<url><loc>${BASE}/em-foco/${slug}/</loc><lastmod>${t.dataAtualizacao}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>`),
  ].join('\n  ');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  ${urls}\n</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
