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

function drawList() {
  const a = cur();
  const box = $('#list');
  if (!a || !a.party) { box.replaceChildren(el('p', 'empty', 'Entre no jogo na conta para a equipe e o PC aparecerem aqui.')); return; }
  const q = $('#search').value.trim().toLowerCase();
  const hit = (m) => !q || nameOf(m).toLowerCase().includes(q);
  const row = (m) => {
    const b = el('button', `mon${m.uid === uid ? ' on' : ''}`, sprite(m), el('span', '', el('b', '', nameOf(m)), el('small', '', `Nv. ${m.lv}`)));
    b.dataset.uid = m.uid;
    b.addEventListener('click', () => { uid = m.uid; mark(); drawDetail(); });
    return b;
  };
  const party = a.party.filter(hit);
  const pc = (a.box || []).filter(hit).sort((x, y) => y.lv - x.lv || x.dex - y.dex);
  const out = [];
  if (party.length) out.push(el('h3', '', 'Equipe'), ...party.map(row));
  if (pc.length) out.push(el('h3', '', `PC · ${pc.length}`), ...pc.slice(0, limit).map(row));
  if (pc.length > limit) {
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
  pick.addEventListener('focus', () => pick.select());
  pick.addEventListener('change', () => {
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

  box.replaceChildren(
    el('div', 'head', sprite(m), el('div', '', el('h1', '', nameOf(m)),
      el('div', 'types', ...(sp ? sp.types : []).map((t) => el('span', `type t-${t}`, TYPES[t] || t)), el('span', 'muted', `Nv. ${m.lv} · ${NATURES[m.nature] || ''}`)), ivs)),
    el('div', 'ask', el('label', '', 'Hunt', pick), el('label', 'check', chk, 'Incluir TMs que ele pode aprender')),
    result);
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

function draw() { drawAccounts(); drawList(); drawDetail(); }

$('#hunts').replaceChildren(...[...byLabel.keys()].map((l) => { const o = el('option'); o.value = l; return o; }));
$('#search').addEventListener('input', () => { limit = PAGE; drawList(); });

window.analysis.onData((d) => {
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
  if ((!before && now) || (!huntId && had && had.where !== cur().where)) drawDetail();
});
window.analysis.ready();
