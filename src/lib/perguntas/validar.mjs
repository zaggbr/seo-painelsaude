// Validação das páginas de perguntas (/perguntas/).
// Módulo puro: usado pelo build (src/lib/perguntas/carregar.ts) e por
// scripts/check-perguntas.mjs. Erro = o build falha. Aviso = só imprime.

// Domínios aceitos em `fontes`. Vale o domínio exato ou qualquer subdomínio.
// Governo (inclui Anvisa, Ministério da Saúde, planalto.gov.br, conselhos .gov.br),
// Legislativo, Judiciário, Ministério Público, OMS/OPAS e conselhos de classe.
export const DOMINIOS_OFICIAIS = [
  'gov.br', 'leg.br', 'jus.br', 'mp.br',
  'who.int', 'paho.org',
  // Conselhos federais (.org.br)
  'cfm.org.br', 'cff.org.br', 'cfo.org.br', 'cfp.org.br', 'cfn.org.br',
  'cfess.org.br', 'confef.org.br', 'fonoaudiologia.org.br',
  // Conselhos regionais (.org.br) mais usados — acrescente quando precisar
  'cremesp.org.br', 'cremerj.org.br', 'cremers.org.br', 'crmpr.org.br',
  'crmmg.org.br', 'cremeb.org.br', 'crfsp.org.br', 'crosp.org.br', 'crpsp.org.br',
];

// Regra editorial: a resposta não cita lei/norma no meio do texto.
// As fontes ficam no bloco "Referências". Só aviso.
const PADROES_CITACAO = [
  /\bLei\s+n[º°o.]/i,
  /\bPortaria\b/i,
  /\bRDC\b/,
  /\bart\.\s*\d/i,
  /\bconforme\s+(a|o)\b/i,
];

const RE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RE_SEMANA = /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/;
const RE_DATA = /^\d{4}-\d{2}-\d{2}$/;
const RE_YT = /^[A-Za-z0-9_-]{11}$/;

export function dominioOficial(url) {
  let host;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    host = u.hostname.toLowerCase();
  } catch {
    return false;
  }
  return DOMINIOS_OFICIAIS.some((d) => host === d || host.endsWith('.' + d));
}

const palavras = (s) => (s || '').trim().split(/\s+/).filter(Boolean).length;
const dataValida = (s) => RE_DATA.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));
const ehTexto = (v) => typeof v === 'string' && v.trim().length > 0;

/**
 * @param {{ arquivo: string, dados: any }[]} silos  um item por <silo>.json
 * @param {any} semana  conteúdo de _semana.json (ou null)
 * @param {{ imagemInfo?: (caminho: string) => ({width:number,height:number}|null) }} [opts]
 * @returns {{ erros: string[], avisos: string[] }}
 */
export function validar(silos, semana, opts = {}) {
  const erros = [];
  const avisos = [];
  const idsGlobais = new Map(); // id -> silo

  for (const { arquivo, dados: s } of silos) {
    const nomeArq = arquivo.replace(/^.*\//, '').replace(/\.json$/, '');
    const E = (msg) => erros.push(`[${nomeArq}.json] ${msg}`);
    const A = (msg) => avisos.push(`[${nomeArq}.json] ${msg}`);

    if (!s || typeof s !== 'object') { E('o arquivo não é um objeto JSON'); continue; }
    if (s.silo !== nomeArq) E(`"silo" ("${s.silo}") precisa ser igual ao nome do arquivo ("${nomeArq}")`);
    if (!RE_ID.test(nomeArq)) E('nome do arquivo precisa ser minúsculo, sem acento, com hífens');
    for (const campo of ['nome', 'titulo', 'intro']) if (!ehTexto(s[campo])) E(`"${campo}" é obrigatório`);
    if (s.url_guia !== null && s.url_guia !== undefined && !ehTexto(s.url_guia)) E('"url_guia" deve ser texto ou null');
    if (s.curso) {
      for (const campo of ['nome', 'url', 'imagem']) if (!ehTexto(s.curso[campo])) E(`"curso.${campo}" é obrigatório quando há curso`);
      if (s.curso.imagem) checarImagem(s.curso.imagem, 600, `curso.imagem`, A, opts);
    }
    if (!Array.isArray(s.perguntas)) { E('"perguntas" precisa ser uma lista'); continue; }

    const idsSilo = new Set();
    s.perguntas.forEach((p, i) => {
      const ref = `pergunta ${p?.id ? `"${p.id}"` : `#${i + 1}`}`;
      const PE = (msg) => E(`${ref}: ${msg}`);
      const PA = (msg) => A(`${ref}: ${msg}`);
      if (!p || typeof p !== 'object') { PE('não é um objeto'); return; }

      // id
      if (!ehTexto(p.id) || !RE_ID.test(p.id)) PE('"id" precisa ser minúsculo, sem acento, com hífens');
      else {
        if (idsSilo.has(p.id)) PE(`"id" repetido dentro do silo`);
        else if (idsGlobais.has(p.id)) PE(`"id" já usado no silo "${idsGlobais.get(p.id)}"`);
        idsSilo.add(p.id);
        if (!idsGlobais.has(p.id)) idsGlobais.set(p.id, nomeArq);
      }

      for (const campo of ['pergunta', 'resposta_curta', 'resposta_md']) if (!ehTexto(p[campo])) PE(`"${campo}" é obrigatório`);
      if (!['A', 'B', 'C'].includes(p.letra)) PE('"letra" precisa ser A, B ou C');
      if (typeof p.sensivel !== 'boolean') PE('"sensivel" precisa ser true ou false');
      if (p.subtema !== undefined && p.subtema !== null && !ehTexto(p.subtema)) PE('"subtema" deve ser texto');

      // fontes
      if (!Array.isArray(p.fontes) || p.fontes.length === 0) PE('"fontes" precisa de pelo menos 1 fonte oficial');
      else p.fontes.forEach((f, j) => {
        if (!ehTexto(f?.nome) || !ehTexto(f?.url)) PE(`fonte ${j + 1} precisa de "nome" e "url"`);
        else if (!dominioOficial(f.url)) PE(`fonte ${j + 1} (${f.url}) não é de domínio oficial (gov.br, conselhos, legislação, OMS/OPAS). Imprensa não conta`);
      });

      // próximo passo
      const pp = p.proximo_passo;
      if (!pp || !['silo', 'guia', 'curso'].includes(pp.tipo)) PE('"proximo_passo.tipo" precisa ser silo, guia ou curso');
      else {
        if (!ehTexto(pp.texto) || !ehTexto(pp.url)) PE('"proximo_passo" precisa de "texto" e "url"');
        if (pp.tipo === 'curso' && !s.curso) PE('"proximo_passo.tipo" = curso, mas o silo não tem "curso"');
      }
      if (p.letra === 'C' && pp?.tipo !== 'curso') PE('letra C exige "proximo_passo.tipo" = "curso"');

      // vídeo
      const v = p.video;
      if (!v || typeof v !== 'object') PE('"video" é obrigatório (use youtube_id: null se ainda não houver)');
      else {
        if (v.youtube_id !== null && v.youtube_id !== undefined && !RE_YT.test(v.youtube_id)) PE('"video.youtube_id" inválido (11 caracteres)');
        if (!dataValida(v.publicado)) PE('"video.publicado" precisa ser AAAA-MM-DD');
        if (v.miniatura) checarImagem(v.miniatura, 480, 'video.miniatura', PA, opts);
        else if (v.youtube_id) PA('tem youtube_id mas não tem miniatura');
      }

      if (!RE_SEMANA.test(p.semana || '')) PE('"semana" precisa ser AAAA-Www (ex.: 2026-W52)');
      if (!dataValida(p.revisado)) PE('"revisado" precisa ser AAAA-MM-DD');

      // avisos de texto
      const nc = palavras(p.resposta_curta);
      if (ehTexto(p.resposta_curta) && (nc < 40 || nc > 60)) PA(`resposta_curta com ${nc} palavras (alvo: 40 a 60)`);
      const nm = palavras(p.resposta_md);
      if (nm > 200) PA(`resposta_md com ${nm} palavras (alvo: até 200)`);
      for (const campo of ['resposta_curta', 'resposta_md']) {
        const achado = PADROES_CITACAO.map((re) => (p[campo] || '').match(re)?.[0]).filter(Boolean);
        if (achado.length) PA(`${campo} cita norma no texto ("${achado.join('", "')}"). Leve a fonte para "Referências"`);
      }
    });
  }

  if (semana) {
    if (!RE_SEMANA.test(semana.semana || '')) erros.push('[_semana.json] "semana" precisa ser AAAA-Www');
    else if (silos.length && !silos.some(({ dados }) => dados?.perguntas?.some?.((p) => p.semana === semana.semana))) {
      avisos.push(`[_semana.json] nenhuma pergunta da semana ${semana.semana}: o bloco "Desta semana" não aparece`);
    }
  }

  return { erros, avisos };
}

function checarImagem(caminho, larguraMax, campo, aviso, opts) {
  if (!caminho.startsWith('/img/')) { aviso(`${campo} deve ficar em /img/ (${caminho})`); return; }
  if (!caminho.endsWith('.webp')) aviso(`${campo} deve ser WebP (${caminho})`);
  if (!opts.imagemInfo) return;
  const info = opts.imagemInfo(caminho);
  if (!info) aviso(`${campo}: arquivo não encontrado em public${caminho}`);
  else if (info.width > larguraMax) aviso(`${campo}: ${info.width}px de largura (máximo ${larguraMax}px)`);
}
