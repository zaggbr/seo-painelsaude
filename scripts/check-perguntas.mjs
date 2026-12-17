#!/usr/bin/env node
// Testa a validação de /perguntas/ sem rodar o build inteiro.
//   npm run check:perguntas
// 1. Os dados reais e os de teste precisam passar.
// 2. Casos inválidos montados a partir dos dados de teste precisam falhar
//    (ou avisar) com a mensagem certa.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validar } from '../src/lib/perguntas/validar.mjs';
import { infoImagem } from '../src/lib/perguntas/imagem.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const opts = { imagemInfo: (c) => infoImagem(c, raiz) };
let falhas = 0;

function ler(dir) {
  const abs = join(raiz, dir);
  if (!existsSync(abs)) return { silos: [], semana: null };
  const silos = [];
  let semana = null;
  for (const f of readdirSync(abs).filter((n) => n.endsWith('.json'))) {
    const dados = JSON.parse(readFileSync(join(abs, f), 'utf-8'));
    if (f === '_semana.json') semana = dados;
    else if (!f.startsWith('_')) silos.push({ arquivo: `${dir}/${f}`, dados });
  }
  return { silos, semana };
}

for (const dir of ['src/data/perguntas', 'src/data/perguntas/__teste__']) {
  const { silos, semana } = ler(dir);
  const { erros, avisos } = validar(silos, semana, opts);
  avisos.forEach((a) => console.log(`  aviso  ${a}`));
  if (erros.length) { falhas++; console.log(`✗ ${dir}: ${erros.length} erro(s)`); erros.forEach((e) => console.log('    ' + e)); }
  else console.log(`✓ ${dir}: ${silos.length} silo(s) válidos`);
}

const base = ler('src/data/perguntas/__teste__');
const clone = () => structuredClone(base.silos);
const silo = (silos) => silos.find((s) => s.dados.curso).dados;

const casos = [
  {
    nome: 'fonte de imprensa',
    tipo: 'erro', espera: 'não é de domínio oficial',
    montar: (s) => { silo(s).perguntas[0].fontes = [{ nome: 'G1', url: 'https://g1.globo.com/saude/' }]; },
  },
  {
    nome: 'domínio que imita gov.br',
    tipo: 'erro', espera: 'não é de domínio oficial',
    montar: (s) => { silo(s).perguntas[0].fontes = [{ nome: 'Falso', url: 'https://saude-gov.br.exemplo.com/' }]; },
  },
  {
    nome: 'sem fontes',
    tipo: 'erro', espera: 'pelo menos 1 fonte',
    montar: (s) => { silo(s).perguntas[0].fontes = []; },
  },
  {
    nome: 'id repetido no silo',
    tipo: 'erro', espera: 'repetido dentro do silo',
    montar: (s) => { const p = silo(s).perguntas; p.push({ ...structuredClone(p[1]) }); },
  },
  {
    nome: 'id repetido em outro silo',
    tipo: 'erro', espera: 'já usado no silo',
    montar: (s) => { const outro = s.find((x) => !x.dados.curso).dados; outro.perguntas[0].id = silo(s).perguntas[0].id; },
  },
  {
    nome: 'letra C sem curso',
    tipo: 'erro', espera: 'letra C exige',
    montar: (s) => { const p = silo(s).perguntas.find((x) => x.letra === 'C'); p.proximo_passo = { tipo: 'silo', texto: 'x', url: '#x' }; },
  },
  {
    nome: 'OMS/OPAS aceitas',
    tipo: 'ok',
    montar: (s) => { silo(s).perguntas[0].fontes = [{ nome: 'OPAS', url: 'https://www.paho.org/pt' }, { nome: 'OMS', url: 'https://www.who.int/' }]; },
  },
  {
    nome: 'citação de norma no texto',
    tipo: 'aviso', espera: 'cita norma no texto',
    montar: (s) => { silo(s).perguntas[0].resposta_md += ' Conforme a Lei nº 8.080, art. 2, e a RDC 44.'; },
  },
];

for (const c of casos) {
  const silos = clone();
  c.montar(silos);
  const { erros, avisos } = validar(silos, base.semana, opts);
  let ok;
  if (c.tipo === 'ok') ok = erros.length === 0;
  else if (c.tipo === 'erro') ok = erros.some((e) => e.includes(c.espera));
  else ok = erros.length === 0 && avisos.some((a) => a.includes(c.espera));
  if (!ok) { falhas++; console.log(`✗ caso "${c.nome}"`, { erros, avisos }); }
  else console.log(`✓ caso "${c.nome}" → ${c.tipo}`);
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTudo certo.');
