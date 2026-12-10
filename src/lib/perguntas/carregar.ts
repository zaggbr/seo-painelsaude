// Carrega e valida src/data/perguntas/*.json no build.
// Erro de validação = o build falha. Avisos só aparecem no log.
//
// Dados de teste (src/data/perguntas/__teste__/) entram:
//  - com PERGUNTAS_TESTE=1 (build local), ou
//  - em pré-visualização do Cloudflare Pages (ramo != main) enquanto não houver
//    nenhum silo real. Em produção nunca. Em modo teste tudo sai com noindex.
import { validar } from './validar.mjs';
import { infoImagem } from './imagem.mjs';

export interface Fonte { nome: string; url: string }
export interface Pergunta {
  id: string;
  pergunta: string;
  termo?: string;
  letra: 'A' | 'B' | 'C';
  subtema?: string | null;
  resposta_curta: string;
  resposta_md: string;
  fontes: Fonte[];
  sensivel: boolean;
  proximo_passo: { tipo: 'silo' | 'guia' | 'curso'; texto: string; url: string };
  video: { youtube_id: string | null; miniatura: string | null; publicado: string };
  semana: string;
  revisado: string;
}
export interface Curso { nome: string; url: string; imagem: string }
export interface Silo {
  silo: string;
  nome: string;
  titulo: string;
  intro: string;
  url_guia: string | null;
  curso: Curso | null;
  perguntas: Pergunta[];
}

const reais = import.meta.glob('../../data/perguntas/*.json', { eager: true, import: 'default' });
const teste = import.meta.glob('../../data/perguntas/__teste__/*.json', { eager: true, import: 'default' });

const separar = (mod: Record<string, unknown>) => {
  const silos: { arquivo: string; dados: any }[] = [];
  let semana: any = null;
  for (const [arquivo, dados] of Object.entries(mod)) {
    const nome = arquivo.replace(/^.*\//, '');
    if (nome === '_semana.json') semana = dados;
    else if (!nome.startsWith('_')) silos.push({ arquivo, dados });
  }
  return { silos, semana };
};

const real = separar(reais);
const ramo = process.env.CF_PAGES_BRANCH;
export const MODO_TESTE =
  process.env.PERGUNTAS_TESTE === '1' || (!!ramo && ramo !== 'main' && real.silos.length === 0);

const fonte = MODO_TESTE ? separar(teste) : real;

const g = globalThis as any;
const { erros, avisos } = validar(fonte.silos, fonte.semana, { imagemInfo: (c: string) => infoImagem(c) });
if (!g.__perguntasLogado) {
  g.__perguntasLogado = true;
  if (MODO_TESTE) console.warn('[perguntas] MODO TESTE: usando src/data/perguntas/__teste__/ (noindex)');
  for (const a of avisos) console.warn('[perguntas] aviso: ' + a);
}
if (erros.length) {
  throw new Error('[perguntas] dados inválidos:\n  - ' + erros.join('\n  - '));
}

const porData = (a: Pergunta, b: Pergunta) =>
  b.video.publicado.localeCompare(a.video.publicado) || b.semana.localeCompare(a.semana);

export const SILOS: Silo[] = fonte.silos
  .map(({ dados }) => ({ ...dados, curso: dados.curso ?? null, url_guia: dados.url_guia ?? null, perguntas: [...dados.perguntas].sort(porData) }) as Silo)
  .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

export const SEMANA_ATUAL: string | null = fonte.semana?.semana ?? null;

export const TOTAL_PERGUNTAS = SILOS.reduce((n, s) => n + s.perguntas.length, 0);

export const BASE = 'https://painelsaude.com.br';
export const EDITORIAL = { nome: 'Equipe Editorial PainelSaúde', url: '/como-produzimos/' };
export const AVISO_SENSIVEL = 'Este conteúdo é informativo e não substitui a avaliação de um profissional de saúde.';

export const urlSilo = (silo: string) => `/perguntas/${silo}/`;
export const urlPergunta = (silo: string, id: string) => `/perguntas/${silo}/#${id}`;

/** Data mais recente do silo (revisado ou publicação do vídeo). */
export function lastmodSilo(s: Silo): string {
  return s.perguntas.reduce((m, p) => [m, p.revisado, p.video.publicado].sort().pop()!, '');
}
export function lastmodGeral(): string {
  return SILOS.map(lastmodSilo).sort().pop() || '';
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function dataBR(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

/** Link para o curso com UTM de origem (mede o que as perguntas levam ao educta.com.br). */
export function urlCurso(url: string, silo: string): string {
  try {
    const u = new URL(url);
    if (!u.searchParams.has('utm_source')) {
      u.searchParams.set('utm_source', 'painelsaude');
      u.searchParams.set('utm_medium', 'referral');
      u.searchParams.set('utm_campaign', `perguntas-${silo}`);
    }
    return u.toString();
  } catch {
    return url;
  }
}

export { infoImagem };

/** Agrupa por subtema quando o silo passa de 15 perguntas. */
export function agrupar(s: Silo): { subtema: string | null; perguntas: Pergunta[] }[] {
  if (s.perguntas.length <= 15) return [{ subtema: null, perguntas: s.perguntas }];
  const grupos = new Map<string, Pergunta[]>();
  for (const p of s.perguntas) {
    const k = p.subtema?.trim() || 'Outras perguntas';
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k)!.push(p);
  }
  // ordem dos grupos: o que tem a pergunta mais nova primeiro; "Outras" por último
  return [...grupos.entries()]
    .sort(([ka, a], [kb, b]) => (ka === 'Outras perguntas' ? 1 : kb === 'Outras perguntas' ? -1 : porData(a[0], b[0])))
    .map(([subtema, perguntas]) => ({ subtema, perguntas }));
}
