// Os números do jogo que a 📊 Análise usa (Pokémon, golpes e hunts). O deck vem com uma cópia (src/analysis/data.js), e um
// robô no GitHub (.github/workflows/dados.yml) publica outra quando o jogo muda. Aqui o deck confere se há dados mais novos,
// no máximo de 6 em 6 h e só quando a Análise é aberta. É só um arquivo de números, conferido antes de usar: nunca código.
const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');
const { app, net } = require('electron');
const { problem, RULES } = require('./analysis/valid');

const BASE = 'https://raw.githubusercontent.com/MecWirsin/pokeafk-deck/dados/';
const EVERY = 6 * 3600000;
const SOON = 30 * 60000; // com o aviso de "desatualizados" na tela, procura antes: a revisão costuma sair logo
const file = () => path.join(app.getPath('userData'), 'analise-dados.json');
const DAY = /^\d{4}-\d\d-\d\d$/;

let saved = null; // { at, sha, data, state, seen }
let bundled = { at: '', sha: '' };
let busy = null;

function load() {
  if (saved) return saved;
  try { saved = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { saved = {}; }
  if (!saved || typeof saved !== 'object' || (saved.data && problem(saved.data))) saved = {};
  // Só o começo do data.js, para saber o dia e a assinatura dos dados que vieram com o deck.
  const m = /"at":"([\d-]{10})","sha":"([0-9a-f]{64})"/.exec(fs.readFileSync(path.join(__dirname, 'analysis', 'data.js'), 'utf8').slice(0, 400));
  if (m) bundled = { at: m[1], sha: m[2] };
  return saved;
}

async function get(name, max) {
  const r = await net.fetch(BASE + name, { cache: 'no-cache', credentials: 'omit', signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const t = await r.text();
  if (t.length > max) throw new Error(`${name}: grande demais`);
  return t;
}

/** Só os campos esperados, e as frases como texto simples. */
function cleanState(s) {
  if (!s || s.v !== 1) throw new Error('estado em outro formato');
  const day = (d) => (typeof d === 'string' && DAY.test(d) ? d : '');
  return {
    at: day(s.at), checked: day(s.checked), rules: Number.isInteger(s.rules) ? s.rules : 0, sha: /^[0-9a-f]{64}$/.test(s.sha) ? s.sha : '',
    review: s.review ? day(s.review.since) : '',
    changes: (Array.isArray(s.changes) ? s.changes : []).slice(0, 10).filter((c) => c && day(c.at) && Array.isArray(c.lines))
      .map((c) => ({ at: c.at, lines: c.lines.filter((l) => typeof l === 'string').slice(0, 60).map((l) => l.slice(0, 200)) })),
  };
}

/** Os golpes que mudaram: o ritmo medido com eles não vale mais. */
function changedMoves(before, after) {
  let old = before;
  if (!old) {
    const f = require.resolve('./analysis/data.js');
    old = require(f);
    delete require.cache[f]; // só para comparar: não fica na memória
  }
  return Object.keys({ ...old.moves, ...after.moves }).filter((i) => JSON.stringify(old.moves[i]) !== JSON.stringify(after.moves[i])).map(Number);
}

async function look() {
  const s = load();
  const state = cleanState(JSON.parse(await get('estado.json', 200000)));
  let fresh = null;
  if (state.rules === RULES && state.sha && state.at >= bundled.at && state.sha !== s.sha && state.sha !== bundled.sha) {
    const body = await get('dados.json', 5e6);
    if (createHash('sha256').update(body).digest('hex') !== state.sha) throw new Error('os dados chegaram incompletos');
    const data = JSON.parse(body);
    const bad = problem(data);
    if (bad) throw new Error(`dados fora do formato: ${bad}`);
    fresh = changedMoves(s.data && s.at >= bundled.at ? s.data : null, data);
    s.data = data;
    s.at = state.at;
    s.sha = state.sha;
  }
  s.state = state;
  s.seen = Date.now();
  fs.writeFile(file(), JSON.stringify(s), () => {});
  return fresh;
}

/** Confere se há dados mais novos. Se chegaram, devolve os golpes que mudaram; se não, null. Sem internet, a Análise segue com os que tem. */
function refresh() {
  const s = load();
  if (s.seen && Math.abs(Date.now() - s.seen) < (s.state?.review ? SOON : EVERY)) return Promise.resolve(null);
  busy ||= look().catch((e) => { console.error('dados do jogo:', e.message); return null; }).finally(() => { busy = null; });
  return busy;
}

/** O que a janela usa: os dados baixados (só se forem mais novos que os do deck) e a situação deles. */
function current() {
  const s = load();
  const mine = s.data && s.at >= bundled.at && s.sha !== bundled.sha;
  const st = s.state || {};
  return {
    data: mine ? s.data : null,
    info: {
      at: mine ? s.at : bundled.at, checked: st.checked || '', changes: st.changes || [], review: st.review || '',
      update: (st.rules || 0) > RULES, // o jogo mudou uma regra: só uma versão nova do deck acompanha
    },
  };
}

/** Os dados ficam no arquivo; na memória, só enquanto a janela está aberta. */
function release() { if (!busy) saved = null; }

module.exports = { refresh, current, release };
