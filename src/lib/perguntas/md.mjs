// Markdown mínimo para resposta_md: parágrafos, listas (- e 1.), **negrito**,
// *itálico* e [links](url). Escapa o HTML antes; não aceita HTML cru.

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(texto) {
  let s = esc(texto);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, rotulo, url) => {
    const u = url.replace(/&amp;/g, '&');
    if (/^https?:\/\//i.test(u)) {
      const externo = !/^https?:\/\/([a-z0-9-]+\.)*painelsaude\.com\.br(\/|$)/i.test(u);
      return `<a href="${esc(u)}"${externo ? ' rel="noopener"' : ''}>${rotulo}</a>`;
    }
    if (u.startsWith('/') || u.startsWith('#')) return `<a href="${esc(u)}">${rotulo}</a>`;
    return rotulo;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s;
}

export function mdParaHtml(md) {
  const blocos = (md || '').replace(/\r\n/g, '\n').trim().split(/\n{2,}/);
  return blocos
    .map((bloco) => {
      const linhas = bloco.split('\n').map((l) => l.trim()).filter(Boolean);
      if (linhas.length && linhas.every((l) => /^[-*]\s+/.test(l))) {
        return '<ul>' + linhas.map((l) => `<li>${inline(l.replace(/^[-*]\s+/, ''))}</li>`).join('') + '</ul>';
      }
      if (linhas.length && linhas.every((l) => /^\d+[.)]\s+/.test(l))) {
        return '<ol>' + linhas.map((l) => `<li>${inline(l.replace(/^\d+[.)]\s+/, ''))}</li>`).join('') + '</ol>';
      }
      return `<p>${inline(linhas.join(' '))}</p>`;
    })
    .join('\n');
}
