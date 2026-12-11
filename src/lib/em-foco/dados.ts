// Dados do silo /em-foco/ (hub "link na bio" dos vídeos do PainelSaúde).
//
// src/data/em-foco/ciclos/<aaaa-www>.json → um arquivo por ciclo (semana de vídeos).
//   A semana ISO é só organização interna: NUNCA entra na URL pública.
// src/data/em-foco/temas/<slug>.json → página filha /em-foco/<slug>/ (CVI de profissão
//   ou guia de serviço, T1). Enquanto o tema não tem página, o card usa destinoProvisorio.
//
// Hub cumulativo: o build inclui TODOS os cards agendados. Cada card leva no HTML o horário
// em que entra (data-de = `publica`, post no Multipost − 30 min, gravado pelo /agendar).
// O worker.js tira os cards cujo horário não chegou (e um script no navegador faz o mesmo,
// como reserva). Camadas 7/7/14 são CSS por posição, contadas depois do filtro.
// Reagendamento ("volta ao fluxo"): `reentra` gera uma 2ª cópia do card no novo horário,
// e a cópia antiga some quando a nova entra (data-ate).

export interface ItemCiclo {
  id: string;            // id do vídeo (ps-wNN-n-...)
  data: string;          // AAAA-MM-DD, dia de publicação do vídeo
  tipo: 'A' | 'B' | 'C';
  ancora: string;        // id do card (mantém as âncoras antigas de /perguntas/<semana>/)
  chamada: string;       // título do card = chamada do vídeo
  resumo: string;
  tema: string;          // slug da página filha /em-foco/<tema>/
  destinoProvisorio?: string; // usado só enquanto o tema não tem página
  imagem: string;        // /em-foco/img/<id>.webp (quadrado, 480 px)
  publica?: string;      // ISO com fuso (AAAA-MM-DDTHH:MM:SS-03:00): horário do post − 30 min
  reentra?: string;      // ISO: novo horário de entrada, quando o vídeo volta a ser agendado
}

export interface Ciclo {
  ciclo: string;         // AAAA-Www
  titulo: string;
  itens: ItemCiclo[];
}

export interface ItemResolvido extends ItemCiclo {
  href: string;
  externo: boolean;
  temPagina: boolean;
}

export interface CicloResolvido extends Omit<Ciclo, 'itens'> {
  itens: ItemResolvido[];
  inicio: string;
  fim: string;
}

const RE_DATA = /^\d{4}-\d{2}-\d{2}$/;
const RE_SLUG = /^[a-z0-9-]+$/;

function validarCiclo(c: any, arq: string): Ciclo {
  const erros: string[] = [];
  if (!/^\d{4}-W\d{2}$/.test(c?.ciclo ?? '')) erros.push('ciclo deve ser AAAA-Www');
  if (!c?.titulo) erros.push('titulo vazio');
  if (!Array.isArray(c?.itens) || c.itens.length === 0) erros.push('itens vazio');
  (c?.itens ?? []).forEach((it: any, i: number) => {
    const p = `itens[${i}]`;
    if (!it.id) erros.push(`${p}.id vazio`);
    if (!RE_DATA.test(it.data ?? '')) erros.push(`${p}.data inválida`);
    if (!['A', 'B', 'C'].includes(it.tipo)) erros.push(`${p}.tipo deve ser A, B ou C`);
    if (!RE_SLUG.test(it.ancora ?? '')) erros.push(`${p}.ancora inválida`);
    if (!RE_SLUG.test(it.tema ?? '')) erros.push(`${p}.tema inválido`);
    if (!it.chamada || it.chamada.length < 10) erros.push(`${p}.chamada curta`);
    if (!it.resumo || it.resumo.length < 20) erros.push(`${p}.resumo curto`);
    if (!it.imagem?.startsWith('/em-foco/img/')) erros.push(`${p}.imagem fora de /em-foco/img/`);
    if (/utm_/i.test(it.destinoProvisorio ?? '')) erros.push(`${p}.destinoProvisorio não deve ter UTM (é posto no build)`);
    for (const k of ['publica', 'reentra']) if (it[k] && isNaN(Date.parse(it[k]))) erros.push(`${p}.${k} inválido (ISO com fuso)`);
  });
  if (erros.length) throw new Error(`[em-foco] ${arq} inválido:\n  ${erros.join('\n  ')}`);
  return c as Ciclo;
}

const arquivosCiclos = import.meta.glob<{ default: unknown }>('../../data/em-foco/ciclos/*.json', { eager: true });
const arquivosTemas = import.meta.glob<{ default: any }>('../../data/em-foco/temas/*.json', { eager: true });

export const temas: Record<string, any> = Object.fromEntries(
  Object.entries(arquivosTemas).map(([p, m]) => [p.replace(/^.*\//, '').replace(/\.json$/, ''), m.default]),
);

function hojeBRT(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

const DOMINIOS_INTERNOS = ['painelsaude.com.br', 'meu.painelsaude.com.br'];

function resolverHref(it: ItemCiclo, ciclo: string): { href: string; externo: boolean; temPagina: boolean } {
  if (temas[it.tema]) return { href: `/em-foco/${it.tema}/`, externo: false, temPagina: true };
  const destino = it.destinoProvisorio ?? '/em-foco/';
  const url = new URL(destino, 'https://painelsaude.com.br');
  const externo = !DOMINIOS_INTERNOS.includes(url.hostname);
  // UTM só em link externo (regra do projeto). Interno vai limpo.
  if (externo) {
    url.searchParams.set('utm_source', 'painelsaude');
    url.searchParams.set('utm_medium', 'em-foco');
    url.searchParams.set('utm_campaign', `painelsaude-${it.tipo}`);
    url.searchParams.set('utm_content', `${ciclo}-${it.tema}`);
  }
  return { href: url.toString(), externo, temPagina: false };
}

export function carregarCiclos(): CicloResolvido[] {
  const todos = import.meta.env.EMFOCO_TODOS === '1' || process.env.EMFOCO_TODOS === '1';
  const hoje = hojeBRT();
  return Object.entries(arquivosCiclos)
    .map(([p, m]) => validarCiclo(m.default, p.replace(/^.*\//, '')))
    .map((c) => {
      const datas = c.itens.map((i) => i.data).sort();
      const itens = c.itens
        .filter((i) => todos || i.data <= hoje)
        .sort((a, b) => b.data.localeCompare(a.data)) // mais novo primeiro
        .map((i) => ({ ...i, ...resolverHref(i, c.ciclo) }));
      return { ...c, itens, inicio: datas[0], fim: datas[datas.length - 1] };
    })
    .filter((c) => c.itens.length > 0)
    .sort((a, b) => b.ciclo.localeCompare(a.ciclo)); // ciclo mais novo primeiro
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function rotuloPeriodo(inicio: string, fim: string): string {
  const [, mi, di] = inicio.split('-').map(Number);
  const [af, mf, df] = fim.split('-').map(Number);
  if (mi === mf) return `${di} a ${df} de ${MESES[mf - 1]} de ${af}`;
  return `${di} de ${MESES[mi - 1]} a ${df} de ${MESES[mf - 1]} de ${af}`;
}

export function rotuloDia(data: string): string {
  const [, m, d] = data.split('-').map(Number);
  return `${d} ${MESES[m - 1]}`;
}

// Cards permanentes das páginas de tema (CVIs de profissão e guias), para o hub.
// Imagem: capa do vídeo mais recente daquele tema (qualquer data), até o tema ter imagem própria.
export interface CardTemaPagina { slug: string; titulo: string; resumo: string; imagem: string; tipo: string; data: string }

export function cardsTemas(): CardTemaPagina[] {
  const itens = Object.values(arquivosCiclos)
    .flatMap((m: any) => (m.default?.itens ?? []) as ItemCiclo[])
    .sort((a, b) => b.data.localeCompare(a.data));
  return Object.entries(temas)
    .map(([slug, t]) => {
      const capa = t.imagem ? `/em-foco/img/${slug}.webp` : itens.find((i) => i.tema === slug)?.imagem;
      return {
        slug,
        titulo: t.hubTitle ?? t.titulo,
        resumo: t.hubSubtitle ?? t.metaDescription,
        imagem: capa ?? '/em-foco/img/padrao.webp',
        tipo: t.curso ? 'Profissão' : 'Guia',
        data: t.dataAtualizacao as string,
      };
    })
    .sort((a, b) => b.data.localeCompare(a.data) || a.slug.localeCompare(b.slug));
}

// Lista única e cumulativa de cards do hub, mais novo primeiro (pelo horário de entrada).
export interface CardHub extends ItemResolvido { de: number; ate?: number; chave: string }

export const LIMITE_CARDS = 28; // 7 com imagem + 7 sem imagem + 14 só título

export function cardsHub(): CardHub[] {
  const cards: CardHub[] = [];
  for (const [p, m] of Object.entries(arquivosCiclos)) {
    const c = validarCiclo(m.default, p.replace(/^.*\//, ''));
    for (const it of c.itens) {
      const base = { ...it, ...resolverHref(it, c.ciclo) };
      const de = Date.parse(it.publica ?? `${it.data}T11:30:00-03:00`); // sem horário: post padrão 12:00 − 30 min
      if (it.reentra) {
        const re = Date.parse(it.reentra);
        cards.push({ ...base, de, ate: re, chave: `${it.id}-1` });
        cards.push({ ...base, de: re, chave: `${it.id}-2` });
      } else {
        cards.push({ ...base, de, chave: it.id });
      }
    }
  }
  return cards.sort((a, b) => b.de - a.de);
}
