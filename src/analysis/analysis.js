// A janela 📊 Análise: escolhe a conta, o Pokémon e a hunt, e mostra os melhores golpes. A conta roda aqui (calc.js).
const K = globalThis.analysisCalc;
const $ = (s) => document.querySelector(s);
const TYPES = {
  normal: 'Normal', fire: 'Fogo', water: 'Água', grass: 'Planta', electric: 'Elétrico', ice: 'Gelo', fighting: 'Lutador', poison: 'Veneno', ground: 'Terra',
  flying: 'Voador', psychic: 'Psíquico', bug: 'Inseto', rock: 'Pedra', ghost: 'Fantasma', dragon: 'Dragão', dark: 'Sombrio', steel: 'Aço', fairy: 'Fada',
};
const NATURES = ['Hardy', 'Lonely', 'Brave', 'Adamant', 'Naughty', 'Bold', 'Docile', 'Relaxed', 'Impish', 'Lax', 'Timid', 'Hasty', 'Serious', 'Jolly', 'Naive',
  'Modest', 'Mild', 'Quiet', 'Bashful', 'Rash', 'Calm', 'Gentle', 'Sassy', 'Careful', 'Quirky'];
const STATS = ['HP', 'Atq', 'Def', 'At.E', 'Df.E', 'Vel'];
const PAGE = 60;
const ENOUGH = 5 * 60000; // com 5 minutos de caça o ritmo já conta como medido

const HUNTS = K.hunts().sort((a, b) => a.name.localeCompare(b.name) || a.recLv - b.recLv);
const label = (h) => `${h.name} (nv. ${h.recLv})`;
const byLabel = new Map();
const byId = new Map();
for (const h of HUNTS) {
  let l = label(h);
  if (byLabel.has(l)) l = `${h.name} · ${h.region} (nv. ${h.recLv})`;
  while (byLabel.has(l)) l += ' ·';
  byLabel.set(l, h);
  byId.set(h.id, l);
}

let accounts = [];
let acc = -1;
let uid = null;
let huntId = null; // null: a hunt em que a conta está
let tms = false;
let tab = 'hunts';
let region = '';
let risky = false;
let rows = 12;
let wildQ = '';
let tierQ = '';
let tiers = null; // a tier list do PokeAFK Tools, quando ele está instalado
const REGIONS = { kanto: 'Kanto', johto: 'Johto', hoenn: 'Hoenn', boreal: 'Sinnoh', outland: 'Outland', frontier: 'Fronteira', orre: 'Orre', nightmare: 'Nightmare' };
const cache = new Map(); // o ranking já calculado, enquanto nada mudou
let limit = PAGE;

function el(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids.filter((k) => k !== null && k !== undefined));
  return e;
}
function sprite(m) {
  const i = el('img');
  i.alt = '';
  i.loading = 'lazy';
  i.addEventListener('error', () => i.classList.add('gone'), { once: true });
  i.src = `https://pokeafk.io/assets/mon/front/${m.dex}${m.shiny ? 's' : ''}.png`;
  return i;
}
const nameOf = (m) => (K.species(m.dex)?.name || `Nº ${m.dex}`) + (m.shiny ? ' ★' : '');
const num = (v, d = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const cur = () => accounts[acc];
const allOf = (a) => [...(a.party || []), ...(a.box || [])];

const TIER_FOR = ['Hunt', 'Boss', 'PvP'];
/** O tier de uma espécie é o da melhor forma final dela. Devolve [{ tier, name }] para Hunt, Boss e PvP. */
function tierOf(dex) {
  if (!tiers) return null;
  const finals = tiers.finals[dex] || [dex];
  const out = TIER_FOR.map((_, k) => finals.filter((d) => tiers.own[d] && tiers.own[d][k])
    .map((d) => ({ tier: tiers.own[d][k], name: K.species(d)?.name || '' }))
    .sort((a, b) => 'SABCD'.indexOf(a.tier) - 'SABCD'.indexOf(b.tier))[0] || null);
  return out.some(Boolean) ? out : null;
}
function tierChips(dex) {
  const t = tierOf(dex);
  if (!t) return null;
  return el('span', 'tiers', ...t.map((x, k) => {
    if (!x) return null;
    const c = el('span', 'tier', el('i', `g-${x.tier}`, x.tier), TIER_FOR[k]);
    c.title = `Tier ${x.tier} em ${TIER_FOR[k]}${x.name && x.name !== K.species(dex)?.name ? `, como ${x.name}` : ''} (PokeAFK Tools)`;
    return c;
  }));
}
/** O melhor tier entre os selvagens de uma hunt, para o filtro. */
const bestTier = (h) => Math.min(9, ...h.slots.flatMap((s) => (tierOf(s[0]) || []).filter(Boolean).map((x) => 'SABCD'.indexOf(x.tier))));

function drawAccounts() {
  $('#accounts').replaceChildren(...accounts.map((a, i) => {
    const lead = a.on && a.party && a.party[0];
    const sub = !a.on ? 'sem leitura neste teste' : lead ? `${nameOf(lead)} · Nv. ${lead.lv}` : 'esperando entrar no jogo';
    const b = el('button', `acc${i === acc ? ' on' : ''}`, lead ? sprite(lead) : el('i'), el('span', '', el('b', '', a.name), el('small', '', sub),
      a.where && byId.has(a.where) ? el('small', '', byId.get(a.where)) : null));
    b.disabled = !lead;
    b.addEventListener('click', () => { if (i === acc) return; acc = i; uid = lead.uid; huntId = null; limit = PAGE; draw(); });
    return b;
  }));
}

// Equipe e PC recolhem com um clique no título; a janela lembra da última escolha.
let closed = {};
try { closed = JSON.parse(localStorage.getItem('recolhidos')) || {}; } catch { /* começa com tudo aberto */ }
function section(id, title, count, searching, kids) {
  const shut = !!closed[id] && !searching; // na busca, os dois lados aparecem
  const b = el('button', 'sec', el('span', 'arrow', shut ? '▸' : '▾'), `${title} · ${count}`);
  b.setAttribute('aria-expanded', String(!shut));
  b.title = shut ? 'Mostrar' : 'Esconder';
  b.addEventListener('click', () => {
    closed[id] = !closed[id];
    try { localStorage.setItem('recolhidos', JSON.stringify(closed)); } catch { /* vale só até fechar */ }
    drawList();
  });
  return shut ? [b] : [b, ...kids()];
}

function drawList() {
  const a = cur();
  const box = $('#list');
  if (!a || !a.party) { box.replaceChildren(el('p', 'empty', 'Entre no jogo na conta para a equipe e o PC aparecerem aqui.')); return; }
  const q = $('#search').value.trim().toLowerCase();
  const hit = (m) => !q || nameOf(m).toLowerCase().includes(q);
  const row = (m) => {
    const b = el('button', `mon${m.uid === uid ? ' on' : ''}`, sprite(m), el('span', '', el('b', '', nameOf(m)), el('small', '', `Nv. ${m.lv}`)));
    b.dataset.uid = m.uid;
    b.addEventListener('click', () => { uid = m.uid; rows = 12; mark(); drawDetail(); });
    return b;
  };
  const party = a.party.filter(hit);
  const pc = (a.box || []).filter(hit).sort((x, y) => y.lv - x.lv || x.dex - y.dex);
  const out = [];
  if (party.length) out.push(...section('equipe', 'Equipe', party.length, !!q, () => party.map(row)));
  if (pc.length) out.push(...section('pc', 'PC', pc.length, !!q, () => pc.slice(0, limit).map(row)));
  if (pc.length > limit && (q || !closed.pc)) {
    const more = el('button', 'more', `Mostrar mais ${Math.min(PAGE, pc.length - limit)}`);
    more.addEventListener('click', () => { limit += PAGE; drawList(); });
    out.push(more);
  }
  if (!out.length) out.push(el('p', 'empty', 'Nenhum Pokémon com esse nome.'));
  box.replaceChildren(...out);
}
function mark() {
  for (const b of document.querySelectorAll('.mon')) b.classList.toggle('on', b.dataset.uid === String(uid));
}

/** Verde e vermelho só no que pesa para este Pokémon: o ataque que ele usa, a vida e a velocidade. */
function ivClass(m, k, special) {
  const v = m.ivs[k];
  const top = v >= 31 ? 'max ' : '';
  const main = k === (special ? 3 : 1);
  if (!main && k !== 0 && k !== 5) return top;
  return top + (v >= (main ? 28 : 25) ? 'good' : 'bad');
}

function moveCard(x, now) {
  const isNew = !now.includes(x.id);
  const how = !x.counted ? (K.move(x.id) ? 'não entra na conta' : 'golpe de apoio') : !isNew ? 'já usa' : x.from === 'tm' ? 'precisa da TM' : 'relembrar';
  return el('div', `move t-${x.type}${isNew ? ' new' : ''}`, el('b', '', x.name), el('small', '', how));
}
function setCard(r, now, best) {
  const pct = r.gain === null ? null : r.gain * 100;
  const gain = best === null || pct === null ? null : el('span', `gain${pct >= 1 ? ' up' : ''}`, pct >= 1 ? `+${num(pct, 1)}% de selvagens` : 'igual ao de agora');
  return el('div', `set${best ? ' best' : ''}`,
    el('div', 'line', el('b', '', `${num(r.perHour)} por hora`), el('small', '', `${num(r.kill, 2)} s por selvagem`), gain),
    el('div', 'moves', ...r.moves.map((x) => moveCard(x, now))));
}

function drawDetail() {
  const a = cur();
  const box = $('#detail');
  const m = a && allOf(a).find((x) => x.uid === uid);
  if (!m) { box.replaceChildren(el('p', 'empty', 'Escolha um Pokémon para ver os melhores golpes dele.')); return; }
  const sp = K.species(m.dex);
  const hunt = K.hunt(huntId || a.where) || HUNTS[0];

  const pick = el('input');
  pick.type = 'text';
  pick.setAttribute('list', 'hunts');
  pick.value = byId.get(hunt.id);
  pick.spellcheck = false;
  // Ao clicar, o campo esvazia: assim a lista mostra todas as hunts, não só a que já estava escrita.
  pick.addEventListener('focus', () => { pick.placeholder = byId.get(hunt.id); pick.value = ''; });
  pick.addEventListener('blur', () => { if (!pick.value) pick.value = byId.get(hunt.id); });
  pick.addEventListener('change', () => {
    if (!pick.value.trim()) return;
    const h = byLabel.get(pick.value) || HUNTS.find((x) => x.name.toLowerCase().includes(pick.value.trim().toLowerCase()));
    if (h) { huntId = h.id; drawDetail(); } else pick.value = byId.get(hunt.id);
  });
  const chk = el('input');
  chk.type = 'checkbox';
  chk.checked = tms;
  chk.addEventListener('change', () => { tms = chk.checked; drawDetail(); });

  const result = el('div', '', el('p', 'empty', 'Calculando…'));
  const ivs = el('div', 'ivs');
  const drawIvs = (special) => ivs.replaceChildren(...STATS.map((s, k) => el('div', `iv ${ivClass(m, k, special)}`, el('small', '', s), String(m.ivs[k]))));
  drawIvs(sp ? sp.base[3] > sp.base[1] : false);

  const parts = (...x) => box.replaceChildren(...x.filter(Boolean));
  parts(
    el('div', 'head', sprite(m), el('div', '', el('h1', '', nameOf(m)),
      el('div', 'types', ...(sp ? sp.types : []).map((t) => el('span', `type t-${t}`, TYPES[t] || t)), el('span', 'muted', `Nv. ${m.lv} · ${NATURES[m.nature] || ''}`), tierChips(m.dex)), ivs)),
    el('div', 'tabs', ...[['hunts', 'Melhores hunts'], ['moves', 'Golpes']].map(([id, text]) => {
      const b = el('button', tab === id ? 'on' : '', text);
      b.addEventListener('click', () => { if (tab !== id) { tab = id; drawDetail(); } });
      return b;
    })),
    tab === 'moves' ? el('div', 'ask', el('label', '', 'Hunt', pick), el('label', 'check', chk, 'Incluir TMs que ele pode aprender')) : null,
    result);
  if (tab === 'hunts') { rank(m, sp, a, result, drawIvs); return; }
  // Deixa a tela aparecer antes da conta (uns décimos de segundo).
  const mine = `${uid}|${hunt.id}|${tms}`;
  drawDetail.run = mine;
  setTimeout(() => { if (drawDetail.run === mine && result.isConnected) solve(m, sp, hunt, a, result, drawIvs); }, 30);
}

function solve(m, sp, hunt, a, out, drawIvs) {
  if (!sp || m.form) { out.replaceChildren(el('p', 'empty', 'Esta forma ainda não entra na conta.')); return; }
  const p = a.pace;
  const known = p && p.ms >= ENOUGH && p.kills > 0 ? p.ms / 1000 / p.kills : null;
  const here = known && a.lead === m.uid && a.where === hunt.id;
  // Fora da hunt medida, usa a folga (andar, esperar) que esta conta teve na que foi medida.
  let extra = null;
  if (known && !here && K.hunt(a.where)) {
    const lead = a.party.find((x) => x.uid === a.lead);
    const s = lead && K.simulate(lead, K.hunt(a.where), { seconds: 3600 });
    if (s) extra = Math.max(0, known - s.kill);
  }
  const r = K.bestMoves(m, hunt, { tms, real: here ? known : null, extra });
  if (!r || !r.best.length) { out.replaceChildren(el('p', 'empty', 'Nenhum golpe dele acerta os selvagens desta hunt.')); return; }
  const best = r.best[0];
  drawIvs(best.moves.filter((x) => K.move(x.id)?.special).length > best.moves.length / 2);
  const now = m.moves.map(Number);
  const add = best.moves.filter((x) => !now.includes(x.id)).map((x) => x.name);
  const drop = m.moves.filter((id) => !best.moves.some((x) => x.id === +id)).map((id) => K.moveName(id));
  const list = (n) => (n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}` : n[0]);
  // Golpe de ataque que a conta não sabe medir: o ritmo de agora pode ser maior que o mostrado.
  const blind = r.measured ? [] : m.moves.filter((id) => K.move(id) && !K.usable(K.move(id))).map((id) => K.moveName(id));
  const worth = r.now ? best.gain >= 0.03 : true;
  const tip = !worth ? 'Os golpes de agora já estão entre os melhores aqui. Trocar não compensa.'
    : `Vale trocar: ${drop.length ? `tire ${list(drop)} e ` : ''}coloque ${list(add)}.${blind.length ? ` O ganho pode ser menor: ${list(blind)} não entra na conta.` : ''}`;
  out.replaceChildren(...[
    el('p', 'tip', tip),
    el('h2', '', 'Golpes de agora ', el('span', `mark${r.measured ? ' real' : ''}`, r.measured ? 'medido' : 'estimado')),
    r.now ? setCard(r.now, now, null) : el('p', 'muted', 'Os golpes de agora não derrubam os selvagens desta hunt.'),
    el('h2', '', `Melhores conjuntos, de ${num(r.tried)} testados`),
    ...r.best.map((x, k) => setCard(x, now, k === 0)),
    el('p', 'notes', `${r.measured ? `O ritmo de agora vem de ${num(p.ms / 60000)} minutos medidos nesta hunt.` : known ? 'Estimado com o ritmo que esta conta teve na hunt medida.'
      : 'Estimado pelas regras do jogo. Com 5 minutos de caça medidos, a conta usa o seu ritmo de verdade.'} Ainda não conta o dano que ele leva dos selvagens.`),
  ]);
}

const xp = (v) => (v >= 1e6 ? `${num(v / 1e6, 2)} mi` : v >= 1000 ? `${num(v / 1000)} mil` : num(v));
const riskOf = (hurt) => (hurt <= 0.1 ? ['baixo', 'low'] : hurt <= 0.25 ? ['médio', 'mid'] : ['alto', 'high']);

/** O que se sabe do ritmo da conta: a folga por selvagem (andar, esperar) e o bônus de XP, tirados da hunt medida. */
function context(m, a) {
  let gap = 0.2;
  let known = false;
  const p = a.pace;
  const lead = a.party.find((x) => x.uid === a.lead);
  if (p && p.ms >= ENOUGH && p.kills > 0 && lead && K.hunt(a.where)) {
    const s = K.simulate(lead, K.hunt(a.where), { seconds: 3600 });
    if (s) { gap = Math.max(0, p.ms / 1000 / p.kills - s.kill); known = true; }
  }
  let boost = 1;
  const b = a.boost;
  const h = b && K.hunt(b.where);
  if (h && h.xpKill && b.kills > 0) boost = (b.xp / b.kills / h.xpKill / (1 + K.veteran(a.trainer, b.lv))) * (1 + K.veteran(a.trainer, m.lv));
  return { gap, known, boost, boosted: !!h };
}
const paceKey = (id, m) => `${id}|${m.uid}|${m.lv}|${[...m.moves].sort((x, y) => x - y).join('-')}`;

/** Testa todas as hunts liberadas, em pedaços, para a janela não travar. */
function rank(m, sp, a, out, drawIvs) {
  if (!sp || m.form) { out.replaceChildren(el('p', 'empty', 'Esta forma ainda não entra na conta.')); return; }
  const mine = `${acc}|${uid}|hunts|${Date.now()}`;
  drawDetail.run = mine;
  drawIvs(m.moves.map(K.move).filter((x) => x && x.special).length > m.moves.map(K.move).filter(Boolean).length / 2);
  const ctx = context(m, a);
  const opts = (h, seconds) => {
    const p = (a.paces || {})[paceKey(h.id, m)];
    return { gap: ctx.gap, boost: ctx.boost, seconds, trainerLv: a.trainer || 40, real: p && p.ms >= ENOUGH && p.kills > 0 ? p.ms / 1000 / p.kills : null };
  };
  const open = K.hunts().filter((h) => K.canHunt(h, a.access, a.trainer) !== 'nao');
  const key = [uid, m.lv, m.moves, open.length, ctx.gap.toFixed(2), ctx.boost.toFixed(1)].join('|');
  const done = cache.get(key);
  if (done) { showRank(m, a, ctx, done, out); return; }
  const res = [];
  let i = 0;
  const step = () => {
    if (drawDetail.run !== mine || !out.isConnected) return;
    const until = performance.now() + 25;
    while (i < open.length && performance.now() < until) { const r = K.rate(m, open[i], opts(open[i], 180)); i++; if (r) res.push(r); }
    if (i < open.length) { setTimeout(step, 0); return; }
    res.sort((x, y) => y.xpHour - x.xpHour);
    // As primeiras ganham uma simulação mais longa, que é a que decide a ordem entre elas.
    const near = new Set([...res.filter((x) => x.hurt <= 0.25).slice(0, 40), ...res.slice(0, 20), ...res.filter((x) => x.h.id === a.where)]);
    const all = res.map((x) => (near.has(x) ? K.rate(m, x.h, opts(x.h, 1500)) || x : x)).sort((x, y) => y.xpHour - x.xpHour);
    if (cache.size > 30) cache.clear();
    cache.set(key, all);
    showRank(m, a, ctx, all, out);
  };
  setTimeout(step, 30);
}

function showRank(m, a, ctx, all, out) {
  const here = all.find((x) => x.h.id === a.where);
  const list = all.filter((x) => (risky || x.hurt <= 0.25) && (!region || x.h.region === region)
    && (!tierQ || bestTier(x.h) <= (tierQ === 'S' ? 0 : 1))
    && (!wildQ || x.h.slots.some((s) => (K.species(s[0])?.name || '').toLowerCase().includes(wildQ.toLowerCase()))));
  const again = () => { rows = 12; showRank(m, a, ctx, all, out); };
  const wild = el('input');
  wild.type = 'text';
  wild.placeholder = 'Todos';
  wild.spellcheck = false;
  wild.value = wildQ;
  wild.setAttribute('list', 'wilds');
  wild.addEventListener('change', () => { wildQ = wild.value.trim(); again(); });
  const tier = el('select', '', ...[['', 'Todos'], ['S', 'Só tier S'], ['A', 'Tier S e A']].map(([v, t]) => { const o = el('option', '', t); o.value = v; return o; }));
  tier.value = tierQ;
  tier.addEventListener('change', () => { tierQ = tier.value; again(); });
  const sel = el('select', '', ...[['', 'Todas as regiões'], ...Object.entries(REGIONS)].map(([v, t]) => { const o = el('option', '', t); o.value = v; return o; }));
  sel.value = region;
  sel.addEventListener('change', () => { region = sel.value; rows = 12; showRank(m, a, ctx, all, out); });
  const chk = el('input');
  chk.type = 'checkbox';
  chk.checked = risky;
  chk.addEventListener('change', () => { risky = chk.checked; showRank(m, a, ctx, all, out); });
  const row = (x, pos) => {
    const [risk, cls] = riskOf(x.hurt);
    const kinds = [...new Set(x.h.slots.map((s) => s[0]))];
    const b = el('button', `hunt${x.h.id === a.where ? ' here' : ''}`, el('span', 'pos', pos ? String(pos) : '–'),
      el('span', 'wild', ...kinds.slice(0, 3).map((dex) => sprite({ dex }))),
      el('span', 'who', el('b', '', x.h.name), el('small', '', `${REGIONS[x.h.region] || x.h.region} · nv. ${x.h.recLv}${K.canHunt(x.h, a.access, a.trainer) === 'talvez' ? ' · confira o acesso' : ''}`), tierChips(x.h.main)),
      el('span', 'num', el('b', '', xp(x.xpHour)), el('small', '', 'XP por hora')),
      el('span', 'num', el('b', '', num(x.perHour)), el('small', '', 'selvagens/h')),
      el('span', `num risk ${cls}`, el('b', '', `risco ${risk}`), el('small', '', `cura ₽ ${xp(x.healHour)}/h`)),
      el('span', `mark${x.real ? ' real' : ''}`, x.real ? 'medido' : 'estimado'));
    b.title = `Perde uns ${num(x.hurt * 100)}% da vida por selvagem. Clique para ver os melhores golpes nesta hunt.`;
    b.addEventListener('click', () => { huntId = x.h.id; tab = 'moves'; drawDetail(); });
    return b;
  };
  const best = list[0];
  const gain = best && here && here.xpHour > 0 ? best.xpHour / here.xpHour - 1 : null;
  const tip = !best ? 'Nenhuma hunt com esse filtro serve para ele. Ela pode não estar liberada para a conta, ou ter risco alto: marque risco alto também para conferir.'
    : wildQ || tierQ ? `Com esse filtro, a melhor para ele é ${best.h.name}: uns ${xp(best.xpHour)} de XP por hora, com ₽ ${xp(best.healHour)} por hora em cura.`
      : gain === null ? `A melhor para ele agora é ${best.h.name}, com uns ${xp(best.xpHour)} de XP por hora.`
      : gain < 0.05 ? 'A hunt em que a conta está já é uma das melhores para ele.'
        : `Em ${best.h.name} ele faria uns ${xp(best.xpHour)} de XP por hora: ${gain >= 1 ? `${num(gain + 1, 1)} vezes o` : `${num(gain * 100)}% a mais que o`} da hunt em que a conta está. A cura custaria uns ₽ ${xp(best.healHour)} por hora.`;
  const more = list.length > rows ? el('button', 'more', `Mostrar mais ${Math.min(20, list.length - rows)}`) : null;
  if (more) more.addEventListener('click', () => { rows += 20; showRank(m, a, ctx, all, out); });
  const at = here ? all.filter((x) => risky || x.hurt <= 0.25 || x === here).indexOf(here) + 1 : 0;
  const shown = list.slice(0, rows);
  out.replaceChildren(...[
    el('div', 'ask', el('label', '', 'Pokémon para caçar', wild), el('label', '', 'Região', sel), tiers ? el('label', '', 'Tier', tier) : null, el('label', 'check', chk, 'Risco alto também')),
    el('p', 'tip', tip),
    here && !shown.includes(here) ? el('h2', '', 'A hunt de agora') : null,
    here && !shown.includes(here) ? row(here, at) : null,
    el('h2', '', `Melhores para ele, com os golpes de agora`),
    ...shown.map((x) => row(x, list.indexOf(x) + 1)),
    more,
    el('p', 'notes', `${a.access ? 'Só entram as hunts que as insígnias e os passes da conta liberam.' : 'As insígnias da conta ainda não foram lidas: confira se a hunt está liberada.'} ${ctx.boosted ? `O XP já conta o bônus medido na conta (${num(ctx.boost, 1)} vezes).` : 'XP sem os bônus da conta: eles entram depois de alguns minutos caçando.'} O XP é o do Pokémon. Risco é a vida perdida por selvagem: baixo até 10%, médio até 25%. O gasto com cura é uma estimativa com poções da loja.${tiers ? ' Os tiers são do PokeAFK Tools e valem para a forma final do selvagem, normal ou shiny.' : ''}`),
  ].filter(Boolean));
}

function draw() { drawAccounts(); drawList(); drawDetail(); }

$('#hunts').replaceChildren(...[...byLabel.keys()].map((l) => { const o = el('option'); o.value = l; return o; }));
{
  const seen = new Set(HUNTS.flatMap((h) => h.slots.map((s) => K.species(s[0])?.name)).filter(Boolean));
  $('#wilds').replaceChildren(...[...seen].sort().map((n) => { const o = el('option'); o.value = n; return o; }));
}
$('#search').addEventListener('input', () => { limit = PAGE; drawList(); });

window.analysis.onData((d) => {
  if (d.tiers !== undefined) tiers = d.tiers;
  const had = cur();
  const before = had && had.pace && had.pace.ms >= ENOUGH;
  const lists = d.accounts.some((a) => a.party);
  accounts = d.accounts.map((a, i) => (a.on && !a.party && accounts[i] ? { ...accounts[i], ...a } : a));
  if (acc < 0 || !cur() || !cur().party) {
    acc = accounts.findIndex((a) => a.party && a.party.length);
    uid = acc >= 0 ? cur().party[0].uid : null;
    draw();
    return;
  }
  drawAccounts();
  if (lists) drawList();
  // O detalhe só é refeito quando muda algo que altera a resposta, para não atrapalhar quem está lendo.
  const now = cur().pace && cur().pace.ms >= ENOUGH;
  const news = tab === 'hunts' && had && (!had.boost !== !cur().boost || !had.access !== !cur().access);
  if (news || (!before && now) || (!huntId && had && had.where !== cur().where)) drawDetail();
});
window.analysis.ready();
