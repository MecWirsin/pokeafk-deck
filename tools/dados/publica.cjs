// Decide se os dados novos podem ir para o deck, e escreve em português o que mudou. Não roda nada do jogo: só compara números.
// Uso: node publica.cjs <saída do extrai.mjs> <pasta publicada> [arquivo da mensagem]
// Mudança comum de números: publica. Regra nova, dado sumido ou mudança grande demais: não publica e marca como "a revisar".
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { problem, RULES } = require('../../src/analysis/valid.js');

const [inFile, dir, msgFile] = process.argv.slice(2);
const got = JSON.parse(fs.readFileSync(inFile, 'utf8'));
const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; } };
const force = process.env.REVISADO === 'sim'; // uma pessoa olhou a mudança grande e aprovou
const today = new Date().toISOString().slice(0, 10);
const state = read('estado.json') || { v: 1, game: '', changes: [] };
const bundled = require('../../src/analysis/data.js');
const old = read('dados.json') || bundled;

const pt = (v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : v || 'nenhum');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const TYPE = { normal: 'Normal', fire: 'Fogo', water: 'Água', grass: 'Planta', electric: 'Elétrico', ice: 'Gelo', fighting: 'Lutador', poison: 'Veneno', ground: 'Terra',
  flying: 'Voador', psychic: 'Psíquico', bug: 'Inseto', rock: 'Pedra', ghost: 'Fantasma', dragon: 'Dragão', dark: 'Sombrio', steel: 'Aço', fairy: 'Fada' };
const STAT = ['HP', 'Ataque', 'Defesa', 'Ataque Especial', 'Defesa Especial', 'Velocidade'];
const MOVE = { 1: 'tipo', 2: 'categoria', 4: 'acerto', 7: 'força', 8: 'recarga', 9: 'alcance', 10: 'esquiva', 11: 'disparos', 12: 'preparo', 13: 'efeito próprio' };

function diff(a, b) {
  const lines = [];
  let gone = 0;
  const step = (list, max, rest) => { lines.push(...list.slice(0, max)); if (list.length > max) lines.push(rest(list.length - max)); return list.length; };
  const count = {};
  const moveName = (d, i) => (d.moves[i] ? d.moves[i][0] : d.other[i]) || `golpe ${i}`;

  const moves = [];
  for (const [i, m] of Object.entries(b.moves)) {
    const o = a.moves[i];
    if (!o) { moves.push(`Golpe novo: ${m[0]}`); continue; }
    const parts = Object.entries(MOVE).filter(([k]) => !same(o[k] ?? null, m[k] ?? null)).map(([k, n]) => (['8', '12'].includes(k) ? `${n} de ${pt(o[k] || 0)} s para ${pt(m[k] || 0)} s`
      : ['4', '7'].includes(k) ? `${n} de ${pt(o[k])} para ${pt(m[k])}` : k === '1' ? `tipo de ${TYPE[o[1]] || o[1]} para ${TYPE[m[1]] || m[1]}` : `${n} mudou`));
    if (parts.length) moves.push(`${m[0]}: ${parts.join(', ')}`);
  }
  gone += Object.keys(a.moves).filter((i) => !b.moves[i]).length;
  count.moves = step(moves, 15, (n) => `e mais ${n} golpes`);

  const mons = [];
  for (const [i, s] of Object.entries(b.species)) {
    const o = a.species[i];
    if (!o) { mons.push(`Pokémon novo: ${s[0]}`); continue; }
    const parts = STAT.map((n, k) => (o[2][k] === s[2][k] ? '' : `${n} de ${o[2][k]} para ${s[2][k]}`)).filter(Boolean);
    if (!same(o[1], s[1])) parts.push(`tipo agora é ${s[1].map((t) => TYPE[t] || t).join('/')}`);
    if (o[4] !== s[4]) parts.push('bônus de status mudou');
    const learnt = s[3].filter((x) => !o[3].some((y) => y[1] === x[1])).map((x) => moveName(b, x[1]));
    if (learnt.length) parts.push(`aprende ${[...new Set(learnt)].slice(0, 4).join(', ')}`);
    else if (!same(o[3], s[3])) parts.push('lista de golpes mudou');
    if (parts.length) mons.push(`${s[0]}: ${parts.join(', ')}`);
  }
  gone += Object.keys(a.species).filter((i) => !b.species[i]).length;
  count.species = step(mons, 15, (n) => `e mais ${n} Pokémon`);

  const was = new Map(a.hunts.map((h) => [h[0], h]));
  const now = new Set(b.hunts.map((h) => h[0]));
  const hunts = [];
  for (const h of b.hunts) {
    const o = was.get(h[0]);
    if (!o) { hunts.push(`Hunt nova: ${h[1]} (nv. ${h[3]})`); continue; }
    const parts = [];
    if (o[3] !== h[3]) parts.push(`nível de ${o[3]} para ${h[3]}`);
    if (!same(o[5], h[5])) parts.push('Pokémon que aparecem mudaram');
    if (o[7] !== h[7]) parts.push(`XP por abate de ${pt(o[7])} para ${pt(h[7])}`);
    if (o[10] !== h[10]) parts.push(`drops por abate de ₽ ${pt(o[10])} para ₽ ${pt(h[10])}`);
    if (o[11] !== h[11]) parts.push('chance de shiny mudou');
    if (o[8] !== h[8] || o[9] !== h[9]) parts.push('requisito para entrar mudou');
    if (o[6] !== h[6]) parts.push('força dos selvagens mudou');
    if (parts.length) hunts.push(`${h[1]}: ${parts.join(', ')}`);
  }
  const closed = a.hunts.filter((h) => !now.has(h[0]));
  hunts.push(...closed.map((h) => `Hunt que saiu: ${h[1]}`));
  count.hunts = step(hunts, 12, (n) => `e mais ${n} hunts`);

  if (!same(a.types, b.types)) lines.push('A tabela de vantagens entre tipos mudou');
  if (!same(a.tm, b.tm)) lines.push('Os TMs ou quem pode aprender mudaram');
  const balls = Object.keys(b.catch).filter((i) => a.catch[i] && !same(a.catch[i], b.catch[i])).length;
  if (balls) lines.push(`A chance de capturar mudou em ${balls} Pokémon`);
  return { lines, gone, closed: closed.length, count, balls };
}

const why = [...got.problems];
let d = null;
if (got.data) {
  const bad = problem(got.data);
  if (bad) why.push(`dados fora do formato: ${bad}`);
  else {
    d = diff(old, got.data);
    if (!force) {
      if (d.gone) why.push(`${d.gone} Pokémon ou golpes sumiram`);
      if (d.closed > 40) why.push(`${d.closed} hunts sumiram`);
      if (d.count.moves > 80) why.push(`${d.count.moves} golpes mudaram de uma vez`);
      if (d.count.species > 120) why.push(`${d.count.species} Pokémon mudaram de uma vez`);
      if (!same(old.types, got.data.types)) why.push('a tabela de tipos mudou');
    }
  }
}
// Regra diferente ou formato errado nunca passa, nem revisado: aí é o cálculo do deck que precisa mudar.
const ok = !!d && !why.length;
const sha = (s) => createHash('sha256').update(s).digest('hex');

fs.mkdirSync(dir, { recursive: true });
state.v = 1;
state.rules = RULES;
state.checked = today;
state.game = got.game;
let msg = '';
if (ok) {
  state.review = null;
  if (d.lines.length || !read('dados.json')) {
    const body = JSON.stringify(got.data);
    fs.writeFileSync(path.join(dir, 'dados.json'), body);
    state.at = today;
    state.sha = sha(body);
  }
  if (d.lines.length) {
    state.changes = [{ at: today, lines: d.lines }, ...(state.changes || [])].slice(0, 10);
    msg = `**O jogo mudou** (${today.split('-').reverse().join('/')})\n${d.lines.map((l) => `• ${l}`).join('\n')}\n\nA Análise do pokeAFK Deck já usa os números novos.`;
  }
} else {
  if (!state.review) msg = `**O jogo mudou algo que a Análise ainda não acompanha** (${today.split('-').reverse().join('/')})\nOs números podem estar desatualizados até o deck ser revisado.`;
  state.review = state.review || { since: today };
}
fs.writeFileSync(path.join(dir, 'estado.json'), JSON.stringify(state, null, 1));
if (msgFile) fs.writeFileSync(msgFile, msg.slice(0, 1900));
console.log(ok ? (d.lines.length ? `publicado: ${d.lines.length} mudanças` : 'nada mudou nos números') : `A REVISAR: ${why.join('; ')}`);
if (ok) d.lines.forEach((l) => console.log(' -', l));
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `revisar=${ok ? 'nao' : 'sim'}\n`);
