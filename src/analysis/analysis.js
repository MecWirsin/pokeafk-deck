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
let vsUid = null; // o outro Pokémon da aba Comparar
let level = false; // comparar os dois no mesmo nível
let farmTier = 'A';
let vip = true;
try { vip = localStorage.getItem('vip') !== 'nao'; } catch { /* conta com VIP */ }
let region = '';
let risky = false;
let rows = 12;
let wildQ = '';
let tierQ = '';
let sort = 'xpHour';
try { const s = localStorage.getItem('ordem'); if (['xpHour', 'moneyHour', 'perHour', 'shinyHour'].includes(s)) sort = s; } catch { /* fica no XP */ }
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
function tierChips(dex, onlyGood = false) {
  const all = tierOf(dex);
  const t = all && all.map((x) => (onlyGood && x && !'SA'.includes(x.tier) ? null : x));
  if (!t || !t.some(Boolean)) return null;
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
    const sub = !a.on ? 'conta desligada' : lead ? `${nameOf(lead)} · Nv. ${lead.lv}` : 'esperando entrar no jogo';
    const at = byId.get(a.where);
    const b = el('button', `acc${i === acc ? ' on' : ''}`, lead ? sprite(lead) : el('i'), el('span', '', el('b', '', a.name), el('small', '', sub)));
    if (at) b.title = `Caçando em ${at}`;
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
    el('div', 'tabs', ...[['hunts', 'Melhores hunts'], ['moves', 'Golpes'], ['vs', 'Comparar'], ['shiny', 'Shiny']].map(([id, text]) => {
      const b = el('button', tab === id ? 'on' : '', text);
      b.addEventListener('click', () => { if (tab !== id) { tab = id; drawDetail(); } });
      return b;
    })),
    tab === 'moves' ? el('div', 'ask', el('label', '', 'Hunt', pick), el('label', 'check', chk, 'Incluir TMs que ele pode aprender')) : null,
    tab === 'vs' ? el('div', 'ask', el('label', '', 'Comparar com', other(m, a)), el('label', '', 'Hunt', pick), el('label', 'check', same(), 'Mesmo nível')) : null,
    result);
  if (tab === 'hunts' || tab === 'shiny') { rank(m, sp, a, result, drawIvs); return; }
  if (tab === 'vs') { compare(m, hunt, a, result); return; }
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
  if (h && h.xpKill && b.kills > 0 && b.xp > 0) boost = (b.xp / b.kills / h.xpKill / (1 + K.veteran(a.trainer, b.lv))) * (1 + K.veteran(a.trainer, m.lv));
  const capped = m.lv >= K.maxLv(m);
  return { gap, known, boost: capped ? 0 : boost, full: boost, capped, boosted: !!h && b.xp > 0 };
}
const paceKey = (id, m) => `${id}|${m.uid}|${m.lv}|${[...m.moves].sort((x, y) => x - y).join('-')}`;

/** Testa todas as hunts liberadas, em pedaços, para a janela não travar. */
function rank(m, sp, a, out, drawIvs) {
  if (!sp || m.form) { out.replaceChildren(el('p', 'empty', 'Esta forma ainda não entra na conta.')); return; }
  drawIvs(m.moves.map(K.move).filter((x) => x && x.special).length > m.moves.map(K.move).filter(Boolean).length / 2);
  ranking(m, a, out, begin(), (all, ctx) => (tab === 'shiny' ? showShiny : showRank)(m, a, ctx, all, out));
}
/** Marca a conta que vale agora: quando a pessoa muda de tela, a anterior para. */
function begin() { drawDetail.run = `${Date.now()}|${Math.random()}`; return drawDetail.run; }
function ranking(m, a, out, mine, then) {
  const ctx = context(m, a);
  const opts = (h, seconds) => {
    const p = (a.paces || {})[paceKey(h.id, m)];
    return { gap: ctx.gap, boost: ctx.boost, seconds, trainerLv: a.trainer || 40, real: p && p.ms >= ENOUGH && p.kills > 0 ? p.ms / 1000 / p.kills : null };
  };
  const open = K.hunts().filter((h) => K.canHunt(h, a.access, a.trainer) !== 'nao');
  const key = [acc, a.trainer, m.uid, m.lv, m.moves, open.length, ctx.gap.toFixed(2), ctx.boost.toFixed(1)].join('|');
  const done = cache.get(key);
  if (done) { then(done, ctx); return; }
  const res = [];
  let i = 0;
  const step = () => {
    if (drawDetail.run !== mine || !out.isConnected) return;
    const until = performance.now() + 25;
    while (i < open.length && performance.now() < until) { const r = K.rate(m, open[i], opts(open[i], 180)); i++; if (r) res.push(r); }
    if (i < open.length) { setTimeout(step, 0); return; }
    res.sort(byCol('xpHour'));
    // As primeiras ganham uma simulação mais longa, que é a que decide a ordem entre elas.
    const safe = res.filter((x) => x.hurt <= 0.25);
    const near = new Set([...Object.keys(COLS).flatMap((k) => [...safe].sort(byCol(k)).slice(0, 25)), ...res.slice(0, 15), ...res.filter((x) => x.h.id === a.where)]);
    const all = res.map((x) => (near.has(x) ? K.rate(m, x.h, opts(x.h, 1500)) || x : x)).sort(byCol('xpHour'));
    if (cache.size > 30) cache.clear();
    cache.set(key, all);
    then(all, ctx);
  };
  setTimeout(step, 30);
}

const money = (v) => `${v < 0 ? '−' : ''}₽ ${xp(Math.abs(v))}`;
// As colunas da tabela. Clicar no título ordena por ela.
const COLS = {
  xpHour: ['XP/h', xp, 'XP do Pokémon por hora', (v) => `${xp(v)} de XP por hora`],
  moneyHour: ['₽/h', money, 'Dinheiro por hora vendendo os drops na loja, já sem o gasto com cura', (v) => `${money(v)} por hora`],
  perHour: ['Abates/h', (v) => num(v), 'Selvagens derrotados por hora', (v) => `${num(v)} abates por hora`],
  shinyHour: ['Shiny/h', (v) => (v >= 100 ? 'todos' : num(v, 1)), 'Quantos shinies aparecem por hora, em média (aparecer não é capturar)', (v) => `${num(v, 1)} shiny por hora aparecendo`],
};
const byCol = (k) => (x, y) => y[k] - x[k] || y.xpHour - x.xpHour || y.moneyHour - x.moneyHour;

function choice(text, value, options, set) {
  const s = el('select', '', ...options.map(([v, t]) => { const o = el('option', '', t); o.value = v; return o; }));
  s.value = value;
  s.addEventListener('change', () => set(s.value));
  s.setAttribute('aria-label', text);
  s.title = text;
  return s;
}

function showRank(m, a, ctx, all, out) {
  const again = () => { rows = 12; showRank(m, a, ctx, all, out); };
  const here = all.find((x) => x.h.id === a.where);
  const by = ctx.capped && sort === 'xpHour' ? 'moneyHour' : sort; // no nível máximo não há XP para comparar
  const list = all.filter((x) => (risky || x.hurt <= 0.25) && (!region || x.h.region === region)
    && (!tierQ || bestTier(x.h) <= (tierQ === 'S' ? 0 : 1))
    && (!wildQ || x.h.slots.some((s) => (K.species(s[0])?.name || '').toLowerCase().includes(wildQ.toLowerCase())))).sort(byCol(by));

  const wild = el('input');
  wild.type = 'text';
  wild.placeholder = 'Pokémon para caçar';
  wild.setAttribute('aria-label', 'Pokémon para caçar');
  wild.spellcheck = false;
  wild.value = wildQ;
  wild.setAttribute('list', 'wilds');
  wild.addEventListener('change', () => { wildQ = wild.value.trim(); again(); });
  const chk = el('input');
  chk.type = 'checkbox';
  chk.checked = risky;
  chk.addEventListener('change', () => { risky = chk.checked; again(); });

  const top = Math.max(1, ...list.slice(0, 1).map((x) => x[by]), here ? here[by] : 0);
  const row = (x) => {
    const [risk, cls] = riskOf(x.hurt);
    const isHere = x === here;
    const place = x.h.name.split(' · ');
    const b = el('button', `hunt${isHere ? ' here' : ''}`, sprite({ dex: x.h.main }),
      el('span', 'who', el('span', 'l1', el('b', '', place[0]), isHere ? el('em', '', 'você está aqui') : null, tierChips(x.h.main, true)),
        el('small', '', [place.slice(1).join(' · '), REGIONS[x.h.region] || x.h.region, `nv. ${x.h.recLv}`].filter(Boolean).join(' · '),
          x.real ? el('em', 'real', 'medido') : null, K.canHunt(x.h, a.access, a.trainer) === 'talvez' && a.access ? el('em', 'warn', 'confira o acesso') : null)),
      ...Object.keys(COLS).map((k) => {
        const cell = el('span', `num${k === by ? ' by' : ''}${k === 'moneyHour' && x[k] < 0 ? ' neg' : ''}`, ctx.capped && k === 'xpHour' ? '—' : `${x.real ? '' : '~'}${COLS[k][1](x[k])}`);
        if (k === by) { const bar = el('i', 'fill'); bar.style.setProperty('--w', `${Math.max(0, Math.min(100, (x[k] / top) * 100))}%`); cell.append(bar); }
        return cell;
      }),
      el('span', `num ${cls}`, el('b', '', risk)));
    b.title = `Perde uns ${num(x.hurt * 100)}% da vida por selvagem. Cura: uns ${money(x.healHour)} por hora.\nClique para ver os melhores golpes nesta hunt.`;
    b.addEventListener('click', () => { huntId = x.h.id; tab = 'moves'; drawDetail(); });
    return b;
  };
  const head = el('div', 'hunt thead', el('span'), el('span', '', 'Hunt'), ...Object.entries(COLS).map(([k, [t, , tip]]) => {
    const b = el('button', k === by ? 'on' : '', `${t}${k === by ? ' ↓' : ''}`);
    b.disabled = ctx.capped && k === 'xpHour';
    b.title = b.disabled ? 'Ele está no nível máximo e não ganha XP.' : `${tip}. Clique para ordenar.`;
    b.addEventListener('click', () => { sort = k; try { localStorage.setItem('ordem', k); } catch { /* vale só agora */ } again(); });
    return b;
  }), el('span', 'num', 'Risco'));

  const best = list[0];
  const say = COLS[by][3];
  const more1 = best && here && best !== here && here[by] > 0 ? best[by] / here[by] - 1 : null;
  const tip = !best ? 'Nenhuma hunt com esse filtro. Ela pode não estar liberada para a conta, ou ter risco alto.'
    : best === here || (more1 !== null && more1 < 0.05 && !wildQ && !tierQ && !region) ? 'A hunt em que a conta está já é uma das melhores para ele.'
      : `Melhor: ${best.h.name}, uns ${say(best[by])}${more1 > 0.05 ? ` (${more1 >= 1 ? `${num(more1 + 1, 1)} vezes a` : `${num(more1 * 100)}% a mais que a`} de agora)` : ''}.`;
  const shown = list.filter((x) => x !== here).slice(0, rows);
  const left = list.length - (list.includes(here) ? 1 : 0) - shown.length;
  const more = left > 0 ? el('button', 'more', `Mostrar mais ${Math.min(20, left)}`) : null;
  if (more) more.addEventListener('click', () => { rows += 20; showRank(m, a, ctx, all, out); });
  const how = el('details', 'notes', el('summary', '', 'Como ler esta tabela'),
    el('p', '', a.access ? 'Só entram as hunts que as insígnias e os passes da conta liberam.' : 'As insígnias da conta ainda não foram lidas: confira se a hunt está liberada.'),
    el('p', '', ctx.capped ? 'No nível máximo o Pokémon não ganha XP. Doce Dourado leva o limite de 100 para 300.' : ctx.boosted ? `O XP já conta o bônus medido na conta (${num(ctx.boost, 1)} vezes).` : 'XP sem os bônus da conta: eles entram depois de alguns minutos caçando.'),
    el('p', '', 'O ~ marca o que é estimado. Com 5 minutos de caça na hunt, o ritmo passa a ser o medido.'),
    el('p', '', '₽/h é a venda dos drops na loja menos a cura, sem os bônus de drop da conta e sem as bolas gastas em captura.'),
    el('p', '', 'Shiny/h é quantos aparecem, pela chance normal do jogo. Risco é a vida perdida por selvagem: baixo até 10%, médio até 25%.'),
    tiers ? el('p', '', 'Os selos S e A são do PokeAFK Tools, para a forma final do selvagem, normal ou shiny. Os outros tiers aparecem na página do Pokémon.') : null);
  out.replaceChildren(...[
    el('div', 'ask', wild,
      choice('Região', region, [['', 'Todas as regiões'], ...Object.entries(REGIONS)], (v) => { region = v; again(); }),
      tiers ? choice('Tier', tierQ, [['', 'Todos os tiers'], ['S', 'Só tier S'], ['A', 'Tier S e A']], (v) => { tierQ = v; again(); }) : null,
      el('label', 'check', chk, 'Risco alto')),
    ctx.capped ? el('p', 'tip', `${nameOf(m)} está no nível máximo (${K.maxLv(m)}) e não ganha mais XP. ${by === 'moneyHour' ? 'As hunts estão por dinheiro.' : ''}`.trim()) : null,
    el('p', 'tip', tip),
    el('div', 'table', head, here ? row(here) : null, ...shown.map(row)),
    more, how,
  ].filter(Boolean));
}

const hours = (h) => (h < 1 ? `${num(h * 60)} min` : h < 10 ? `${num(h, 1)} h` : `${num(h)} h`);

/** Farm de shiny: a melhor hunt para cada espécie, da que sai mais rápido para a mais demorada. */
function showShiny(m, a, ctx, all, out) {
  const again = () => { rows = 12; showShiny(m, a, ctx, all, out); };
  const q = wildQ.toLowerCase();
  const good = (dex) => !tiers || !farmTier || (tierOf(dex) || []).some((x) => x && (farmTier === 'S' ? 'S' : 'SA').includes(x.tier));
  let list = all.filter((x) => (risky || x.hurt <= 0.25) && (!region || x.h.region === region)).flatMap((x) => K.shinies(x, vip))
    .filter((x) => (q ? (K.species(x.dex)?.name || '').toLowerCase().includes(q) : good(x.dex))).sort((x, y) => x.hours - y.hours);
  // Sem procurar um Pokémon, cada espécie aparece uma vez, na hunt em que sai mais rápido.
  if (!q) { const seen = new Set(); list = list.filter((x) => !seen.has(x.dex) && seen.add(x.dex)); }

  const wild = el('input');
  wild.type = 'text';
  wild.placeholder = 'Shiny que você quer';
  wild.setAttribute('aria-label', 'Shiny que você quer');
  wild.spellcheck = false;
  wild.value = wildQ;
  wild.setAttribute('list', 'wilds');
  wild.addEventListener('change', () => { wildQ = wild.value.trim(); again(); });
  const check = (on, set) => { const c = el('input'); c.type = 'checkbox'; c.checked = on; c.addEventListener('change', () => { set(c.checked); again(); }); return c; };

  const row = (x) => {
    const [risk, cls] = riskOf(x.r.hurt);
    const b = el('button', `hunt${x.r.h.id === a.where ? ' here' : ''}`, sprite({ dex: x.dex, shiny: true }),
      el('span', 'who', el('span', 'l1', el('b', '', K.species(x.dex)?.name || ''), x.r.h.id === a.where ? el('em', '', 'você está aqui') : null, tierChips(x.dex, true)),
        el('small', '', [x.r.h.name.split(' · ').filter((s) => s !== K.species(x.dex)?.name).join(' · '), REGIONS[x.r.h.region] || x.r.h.region, `nv. ${x.r.h.recLv}`].filter(Boolean).join(' · '),
          K.canHunt(x.r.h, a.access, a.trainer) === 'talvez' && a.access ? el('em', 'warn', 'confira o acesso') : null)),
      el('span', 'num', hours(x.seen)), el('span', 'num', num(x.balls)), el('span', 'num by', `~${hours(x.hours)}`),
      el('span', 'num', x.max ? hours(x.max) : '—'), el('span', `num ${cls}`, el('b', '', risk)));
    b.title = 'Clique para ver os melhores golpes nesta hunt.';
    b.addEventListener('click', () => { huntId = x.r.h.id; tab = 'moves'; drawDetail(); });
    return b;
  };
  const th = (t, tip) => { const s = el('span', 'num', t); s.title = tip; return s; };
  const head = el('div', 'hunt thead', el('span'), el('span', '', 'Shiny'), th('Aparece', 'De quanto em quanto tempo aparece um shiny desta espécie, em média'),
    th('AFK Balls', 'Quantas AFK Balls gasta em média até capturar'), th('Captura', 'Tempo médio caçando até capturar'), th('Máximo', 'Tempo em que a captura fica garantida, com VIP'), th('Risco', 'Vida perdida por selvagem'));
  const best = list[0];
  const left = list.length - rows;
  const more = left > 0 ? el('button', 'more', `Mostrar mais ${Math.min(20, left)}`) : null;
  if (more) more.addEventListener('click', () => { rows += 20; showShiny(m, a, ctx, all, out); });
  out.replaceChildren(...[
    el('div', 'ask', wild, choice('Região', region, [['', 'Todas as regiões'], ...Object.entries(REGIONS)], (v) => { region = v; again(); }),
      tiers ? choice('Tier', farmTier, [['A', 'Tier S e A'], ['S', 'Só tier S'], ['', 'Todos os tiers']], (v) => { farmTier = v; again(); }) : null,
      el('label', 'check', check(vip, (v) => { vip = v; try { localStorage.setItem('vip', v ? 'sim' : 'nao'); } catch { /* vale só agora */ } }), 'Com VIP'),
      el('label', 'check', check(risky, (v) => { risky = v; }), 'Risco alto')),
    el('p', 'tip', best ? `Mais rápido: ${K.species(best.dex)?.name} shiny em ${best.r.h.name}, uns ${hours(best.hours)} de caça em média até capturar.` : 'Nenhuma hunt liberada tem esse shiny. Tente outro filtro ou marque risco alto.'),
    best ? el('div', 'table', head, ...list.slice(0, rows).map(row)) : null, more,
    el('details', 'notes', el('summary', '', 'Como ler esta tabela'),
      el('p', '', 'É uma média: com sorte sai bem antes, com azar passa disso.'),
      el('p', '', 'Conta uma AFK Ball em cada shiny que aparece, começando do zero: as bolas que você já gastou naquela espécie não entram.'),
      el('p', '', 'Não conta bônus. O boost de shiny e o de captura cortam o tempo mais ou menos pela metade, cada um.'),
      el('p', '', 'Sem VIP não há captura garantida, e a média de bolas é maior.')),
  ].filter(Boolean));
}

/** O campo que escolhe o outro Pokémon da comparação. */
function other(m, a) {
  const s = el('select');
  const list = allOf(a).filter((x) => x.uid !== m.uid && K.species(x.dex) && !x.form);
  const party = new Set((a.party || []).map((x) => x.uid));
  const opt = (x) => { const o = el('option', '', `${nameOf(x)} · Nv. ${x.lv} · IVs ${x.ivs.join('/')}`); o.value = x.uid; return o; };
  const group = (t, xs) => { const g = el('optgroup', '', ...xs.map(opt)); g.label = t; return g; };
  const none = el('option', '', 'Escolha um Pokémon');
  none.value = '';
  s.append(none, group('Equipe', list.filter((x) => party.has(x.uid))),
    group('PC', list.filter((x) => !party.has(x.uid)).sort((x, y) => nameOf(x).localeCompare(nameOf(y)) || y.lv - x.lv)));
  s.value = list.some((x) => String(x.uid) === String(vsUid)) ? String(vsUid) : '';
  s.addEventListener('change', () => { vsUid = s.value || null; drawDetail(); });
  return s;
}
function same() {
  const c = el('input');
  c.type = 'checkbox';
  c.checked = level;
  c.addEventListener('change', () => { level = c.checked; drawDetail(); });
  return c;
}

function compare(m, hunt, a, out) {
  const o = allOf(a).find((x) => String(x.uid) === String(vsUid));
  if (!o || o.uid === m.uid) { out.replaceChildren(el('p', 'empty', 'Escolha acima o Pokémon que você quer comparar com este.')); return; }
  if (m.form || !K.species(m.dex)) { out.replaceChildren(el('p', 'empty', 'Esta forma ainda não entra na conta.')); return; }
  const mine = begin();
  const top = Math.max(m.lv, o.lv);
  const two = [m, o].map((x) => (level && x.lv !== top ? { ...x, lv: top } : x));
  setTimeout(() => {
    if (drawDetail.run !== mine || !out.isConnected) return;
    const sides = two.map((x) => {
      const ctx = context(x, a);
      const b = K.bestMoves(x, hunt, { extra: ctx.gap });
      const opts = { gap: ctx.gap, boost: level ? ctx.full : ctx.boost, seconds: 1500, trainerLv: a.trainer || 40 };
      const ids = b && b.best.length ? b.best[0].moves.map((y) => y.id) : null;
      return { m: x, capped: ctx.capped && !level, stats: K.fighter(x).stats, now: K.rate(x, hunt, opts), best: ids && K.rate({ ...x, moves: ids }, hunt, opts), moves: ids ? b.best[0].moves.map((y) => y.name) : [] };
    });
    showCompare(sides, hunt, out);
    // A melhor hunt de cada um vem depois: testa todas as liberadas.
    const ask = (i) => ranking(two[i], a, out, mine, (all) => {
      if (drawDetail.run !== mine) return;
      sides[i].top = all.find((x) => x.hurt <= 0.25) || null;
      showCompare(sides, hunt, out);
      if (i === 0) ask(1);
    });
    ask(0);
  }, 30);
}

function showCompare(sides, hunt, out) {
  const [A, B] = sides;
  const line = (name, get, show, up = true) => {
    const v = sides.map(get);
    const both = v.every((x) => typeof x === 'number');
    const win = !both || Math.abs(v[0] - v[1]) <= Math.max(Math.abs(v[0]), Math.abs(v[1])) * 0.01 ? -1 : (v[0] > v[1]) === up ? 0 : 1;
    return el('div', 'vs', el('span', 'muted', name), ...v.map((x, i) => el('span', i === win ? 'win' : '', x === null || x === undefined ? '—' : show(x))));
  };
  const words = (name, get) => el('div', 'vs', el('span', 'muted', name), ...sides.map((s) => el('span', '', get(s))));
  const who = (s) => `${nameOf(s.m)} nv. ${s.m.lv}`;
  const full = sides.some((s) => s.capped); // no nível máximo não há XP: compara os abates
  const [x, y] = sides.map((s) => (s.best ? s.best[full ? 'perHour' : 'xpHour'] : 0));
  const [w, l] = x >= y ? [A, B] : [B, A];
  const more = Math.max(x, y) / Math.max(1, Math.min(x, y)) - 1;
  const tip = !x && !y ? 'Nenhum dos dois derruba os selvagens desta hunt.' : !Math.min(x, y) ? `Nesta hunt só ${who(w)} dá conta.`
    : more < 0.03 ? `Nesta hunt os dois ${full ? 'derrubam praticamente a mesma quantidade' : 'rendem praticamente o mesmo XP'}.`
      : `Nesta hunt, ${who(w)} ${full ? 'derruba' : 'rende'} ${more >= 1 ? `${num(more + 1, 1)} vezes ${full ? 'os selvagens' : 'o XP'} de` : `${num(more * 100)}% mais ${full ? 'selvagens' : 'XP'} que`} ${who(l)}, cada um com seus melhores golpes.`;
  const cell = (s) => el('span', 'l1', sprite(s.m), el('b', '', nameOf(s.m)), el('small', '', `Nv. ${s.m.lv}`));
  const best = (s) => (s.top === undefined ? 'calculando…' : s.top ? `${s.top.h.name}: ${s.top.xpHour > 0 ? `${xp(s.top.xpHour)} de XP/h` : `${money(s.top.moneyHour)}/h (nível máximo, sem XP)`}` : 'nenhuma segura');
  out.replaceChildren(
    el('p', 'tip', tip),
    el('div', 'table', el('div', 'vs thead', el('span'), cell(A), cell(B)),
      el('div', 'vs sub', `Nesta hunt: ${hunt.name}`),
      line('Abates/h, golpes de agora', (s) => s.now && s.now.perHour, (v) => num(v)),
      line('Abates/h, melhores golpes', (s) => s.best && s.best.perHour, (v) => num(v)),
      line('XP/h, melhores golpes', (s) => (s.capped ? null : s.best && s.best.xpHour), xp),
      line('₽/h, melhores golpes', (s) => s.best && s.best.moneyHour, money),
      line('Vida perdida por selvagem', (s) => s.best && s.best.hurt * 100, (v) => `${num(v, 1)}%`, false),
      words('Melhores golpes', (s) => s.moves.join(', ') || '—'),
      el('div', 'vs sub', 'No geral'),
      words('Melhor hunt, golpes de agora', best),
      ...STATS.map((t, k) => line(t, (s) => s.stats[k], (v) => num(v))),
      words('IVs', (s) => s.m.ivs.join(' / ')),
      words('Natureza', (s) => NATURES[s.m.nature] || '—')),
    el('p', 'notes', 'Verde é o melhor dos dois. Tudo aqui é estimado, com o ritmo e o bônus de XP medidos na conta. Quem tem nível bem abaixo do treinador ganha mais XP; marque "Mesmo nível" para tirar essa diferença.'));
}

function draw() { drawAccounts(); drawList(); drawDetail(); }

$('#hunts').replaceChildren(...[...byLabel.keys()].map((l) => { const o = el('option'); o.value = l; return o; }));
{
  const seen = new Set(HUNTS.flatMap((h) => h.slots.map((s) => K.species(s[0])?.name)).filter(Boolean));
  $('#wilds').replaceChildren(...[...seen].sort().map((n) => { const o = el('option'); o.value = n; return o; }));
}
$('#search').addEventListener('input', () => { limit = PAGE; drawList(); });

/** Embaixo da lista: de que dia são os números do jogo. O clique mostra o que mudou. */
let game = window.analysis.game?.info || null;
const day = (d) => (d ? d.split('-').reverse().join('/') : '');
const newest = () => (game && game.changes[0] ? `${game.changes[0].at} ${game.changes[0].lines.length}` : '');
function drawGame() {
  const b = $('#game');
  b.hidden = !game || !game.at;
  if (b.hidden) return;
  const old = !!(game.review || game.update);
  let seen = '';
  try { seen = localStorage.getItem('novidades') || ''; } catch { /* mostra o ponto */ }
  b.className = old ? 'old' : newest() && seen !== newest() ? 'new' : '';
  b.textContent = old ? '⚠ Números podem estar desatualizados' : `Dados do jogo de ${day(game.at)}`;
  b.title = 'Ver o que mudou no jogo';
}
function showNews() {
  const box = $('#news');
  const close = el('button', 'more', 'Fechar');
  close.addEventListener('click', () => box.close());
  const title = el('h1', '', 'O que mudou no jogo');
  title.id = 'newsTitle';
  box.replaceChildren(...[
    title,
    game.update ? el('p', 'warn', 'O jogo mudou uma regra. Atualize o deck: clique na versão, no canto de baixo da janela principal.')
      : game.review ? el('p', 'warn', `O jogo mudou em ${day(game.review)} algo que a Análise ainda não acompanha. Até a revisão, use os números com cuidado.`) : null,
    ...game.changes.flatMap((c) => [el('h2', '', day(c.at)), el('ul', '', ...c.lines.map((l) => el('li', '', l)))]),
    game.changes.length ? null : el('p', 'muted', 'Nenhuma mudança anotada ainda.'),
    el('p', 'muted', `Números do jogo de ${day(game.at)}${game.checked ? `, conferidos em ${day(game.checked)}` : ''}. O deck procura novidades quando você abre a Análise.`),
    close,
  ].filter(Boolean));
  box.showModal();
  try { localStorage.setItem('novidades', newest()); } catch { /* o ponto volta na próxima vez */ }
  drawGame();
}
$('#game').addEventListener('click', showNews);
window.analysis.onInfo?.((i) => { game = i; drawGame(); });
drawGame();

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
  const news = tab !== 'moves' && had && (!had.boost !== !cur().boost || !had.access !== !cur().access);
  if (news || (!before && now) || (!huntId && had && had.where !== cur().where)) drawDetail();
});
window.analysis.ready();
