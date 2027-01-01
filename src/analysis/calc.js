// O cálculo da análise: dano, status e uma simulação da caça, golpe a golpe. Só contas: não lê nem escreve nada fora.
// Roda na própria janela de análise, para não ocupar o deck. Os números (espécies, golpes e hunts) ficam no data.js; as regras seguem as do jogo e são conferidas contra ele.
(() => {
// Na janela, o deck entrega os dados mais novos que baixou; sem eles, valem os que vieram na versão.
let DATA = typeof module === 'object' ? require('./data.js') : globalThis.analysis?.game?.data || globalThis.analysisData;

const clamp = (a, b, v) => Math.max(a, Math.min(b, v));
const AREA = new Set(['cone', 'circle', 'area', 'beam']);
const NAT = [1, 2, 5, 3, 4]; // a ordem das naturezas: Atq, Def, Vel, Atq.E, Def.E (posições em ivs: HP, Atq, Def, AtqE, DefE, Vel)
const STAR = [0, 0.2, 0.5, 1, 1, 1];
const HIGH_CRIT = new Set(['EFFECT_HIGH_CRITICAL', 'EFFECT_RAZOR_WIND', 'EFFECT_SKY_ATTACK', 'EFFECT_BLAZE_KICK', 'EFFECT_POISON_TAIL']);
const RECOIL = { EFFECT_RECOIL: 1 / 4, EFFECT_DOUBLE_EDGE: 1 / 3, EFFECT_ABSORB: -1 / 2 };

// Golpes que a simulação não sabe medir (dependem de apanhar, de dormir, de carga…) ou que derrubam o próprio Pokémon.
const SKIP_EFFECT = new Set(['EFFECT_EXPLOSION', 'EFFECT_OHKO', 'EFFECT_COUNTER', 'EFFECT_MIRROR_COAT', 'EFFECT_BIDE', 'EFFECT_DREAM_EATER',
  'EFFECT_SNORE', 'EFFECT_FOCUS_PUNCH', 'EFFECT_SPIT_UP', 'EFFECT_RAMPAGE', 'EFFECT_UPROAR', 'EFFECT_RETURN', 'EFFECT_FRUSTRATION', 'EFFECT_FAKE_OUT', 'EFFECT_PERISH_SONG', 'EFFECT_BEAT_UP',
  'EFFECT_ENDEAVOR', 'EFFECT_PAIN_SPLIT', 'EFFECT_ROAR', 'EFFECT_SUPER_FANG', 'EFFECT_PSYWAVE', 'EFFECT_PRESENT', 'EFFECT_HIDDEN_POWER',
  'EFFECT_FLAIL', 'EFFECT_ERUPTION', 'EFFECT_WEATHER_BALL', 'EFFECT_LOW_KICK']);
const SKIP_KEY = new Set(['CRUSH_GRIP', 'WRING_OUT', 'PUNISHMENT', 'TRUMP_CARD', 'FLING']); // a força muda no meio da luta
const usable = (m) => !!m && m.power > 0 && !SKIP_EFFECT.has(m.effect) && !SKIP_KEY.has(m.key);

function species(dex) {
  const s = DATA.species[dex];
  return s && { dex: +dex, name: s[0], types: s[1], base: s[2], learn: s[3], statsX: s[4] || 1 };
}
function move(id) {
  const m = DATA.moves[id];
  if (!m) return null;
  return {
    id: +id, name: m[0], type: m[1], special: !!m[2], power: m[3] > 1 ? m[3] : m[7], accuracy: m[4], effect: m[5], key: m[6],
    cd: m[8] * 1000, area: AREA.has(m[9]), dodge: !!m[10], cast: m[12] * 1000, own: m[13] || null,
  };
}
const huntOf = (h) => ({ id: h[0], name: h[1], region: h[2], recLv: h[3], main: h[4], slots: h[5], bulk: h[6], xpKill: h[7], badge: h[8], minLv: h[9], loot: h[10], shiny: h[11] });
const hunt = (id) => { const h = DATA.hunts.find((x) => x[0] === id); return h ? huntOf(h) : null; };
const hunts = () => DATA.hunts.map(huntOf);

/** Os 6 status no nível: [HP, Atq, Def, Atq.E, Def.E, Vel]. */
function stats(sp, lv, ivs, nature, shiny = false, star = 0, lab = 0) {
  const plus = Math.min(lab, 10) + Math.max(0, lab - 10) / 2;
  const sum = ivs.reduce((s, v) => s + clamp(0, 31, Math.floor(v || 0)), 0);
  const perfect = sum >= 186 ? 1.05 : sum >= 163 ? 1 + (0.025 * (sum - 163)) / 22 : 1;
  const starX = (STAR[star] || 0) + (star && shiny && sum / 6 > 27 ? 0.05 : 0); // shiny com estrela e IVs altos ganha mais um pouco
  const mult = (Math.max(shiny ? 1.5 : 1, sp.statsX) + starX) * perfect;
  const up = NAT[Math.floor(nature / 5)];
  const down = NAT[nature % 5];
  return sp.base.map((b, k) => {
    if (k === 0) return sp.dex === 292 ? 1 : Math.floor((Math.floor(((2 * b + ivs[0] + plus) * lv) / 100) + lv + 10) * mult);
    const v = Math.floor(((2 * b + ivs[k] + plus) * lv) / 100) + 5;
    return Math.floor((up === down ? v : Math.floor(v * (k === up ? 1.1 : k === down ? 0.9 : 1))) * mult);
  });
}

function typeMult(type, types) {
  let t = 1;
  for (const d of new Set(types)) t *= DATA.types[type]?.[d] ?? 1;
  return t;
}

/** Dano de um golpe. `power` é o da vez (o Magnitude sorteia). `targets` 2 ou mais: golpe de área divide a força. */
function damage(m, me, foe, { rand = 92.5, crit = false, targets = 1, power = m.power, pack = 1 } = {}) {
  const mult = typeMult(m.type, foe.types);
  if (!mult || !power) return 0;
  const scale = 0.6 * (targets >= 2 ? 0.75 : 1) * pack;
  // Golpes de dano especial: entram no risco (o selvagem usa), não nos conjuntos sugeridos.
  if (m.effect === 'EFFECT_OHKO') return me.lv >= foe.lv ? foe.stats[0] : 0;
  if (m.key === 'SUPER_FANG') return Math.max(1, Math.floor(foe.stats[0] / 2));
  if (m.key === 'ENDEAVOR') return Math.max(0, foe.stats[0] - me.stats[0]);
  if (m.key === 'PSYWAVE') return Math.max(1, Math.round(Math.max(1, me.lv) * scale));
  if (m.key === 'SONIC_BOOM') return Math.max(1, Math.round(20 * scale));
  if (m.key === 'DRAGON_RAGE') return Math.max(1, Math.round(40 * scale));
  if (m.key === 'SEISMIC_TOSS' || m.key === 'NIGHT_SHADE') return Math.max(1, Math.round(me.lv * scale));
  const atk = me.stats[m.special ? 3 : 1];
  const half = m.effect === 'EFFECT_EXPLOSION' ? 2 : 1;
  const def = Math.max(1, Math.floor(foe.stats[m.special ? 4 : 2] / half));
  let d = Math.floor(Math.floor(Math.floor((2 * me.lv) / 5 + 2) * power * atk / def) / 50) + 2;
  if (crit) d *= 2;
  if (me.types.includes(m.type)) d = Math.floor(d * 1.5);
  d = Math.max(1, Math.floor((Math.floor(d * mult) * rand) / 100));
  return Math.max(1, Math.round(d * scale));
}

const accuracy = (m) => (!m.accuracy || m.key === 'VITAL_THROW' ? 1 : m.dodge ? 1 - (1 - m.accuracy / 100) * 0.5 : m.accuracy / 100);
const critRate = (m) => 1 / (HIGH_CRIT.has(m.effect) ? 8 : 16);
/** Tempo entre golpes: quanto mais Velocidade para o nível, menor (0,7 a 2 s). */
const gcd = (spe, lv) => Math.round(clamp(700, 2000, 1200 * Math.sqrt((1.75 * lv + 5) / Math.max(1, spe))));
const packSize = (recLv) => clamp(1, 6, Math.ceil((recLv - 5) / 10));
const realLv = (region, lv) => (region === 'hoenn' ? Math.round(200 + lv - 175) : lv);

/** O selvagem de um lugar da hunt, no nível `lv`. */
function wildOf(h, s, lv) {
  const sp = species(s[0]);
  const st = stats(sp, lv, [15, 15, 15, 15, 15, 15], 0, false, h.region === 'outland' ? 1 : 0);
  if (h.bulk !== 1) for (const q of [0, 2, 4]) st[q] = Math.max(1, Math.round(st[q] * h.bulk));
  return { lv, types: sp.types, stats: st };
}

// Quantos selvagens batem ao mesmo tempo, em média, por tamanho do grupo (a mesma tabela do jogo).
const MOB = [1, 1, 1.35, 3, 4.4, 5.6, 5.2];
/** Vida que os selvagens da hunt tiram, por segundo, em parte da vida cheia (0,1 = 10%). */
function hurtRate(mon, h) {
  const me = fighter(mon);
  const n = packSize(h.recLv);
  const all = h.slots.reduce((s, x) => s + x[3], 0) || 1;
  let sum = 0;
  for (const s of h.slots) {
    const w = wildOf(h, s, realLv(h.region, Math.round((s[1] + s[2]) / 2)));
    const g = gcd(w.stats[5], w.lv);
    const list = (s[4] || []).map(move).filter(Boolean)
      .map((m) => ({ d: damage(m, w, me, { pack: 1 / n }) * accuracy(m) * (1 + critRate(m)), cd: Math.max(g, m.cd) })).sort((a, b) => b.d - a.d);
    let free = 1 / g;
    let dps = 0;
    for (const m of list) { const use = Math.min(free, 1 / m.cd); dps += use * m.d; free -= use; if (free <= 0) break; }
    sum += (s[3] / all) * dps * 1000;
  }
  return (MOB[n] * sum) / me.stats[0];
}

function fighter(mon) {
  const sp = species(mon.dex);
  return sp && { lv: mon.lv, types: sp.types, stats: stats(sp, mon.lv, mon.ivs, mon.nature, !!mon.shiny, mon.starSign || 0, mon.labLevel || 0) };
}

// Sorteio com semente: as combinações enfrentam a mesma sorte, então a diferença entre elas é dos golpes.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const MAG = [[0.05, 10], [0.15, 30], [0.35, 50], [0.65, 70], [0.85, 90], [0.95, 110], [2, 150]];
const HITS = [2, 2, 2, 3, 3, 3, 4, 5];

/**
 * Caça simulada por `seconds` de jogo. Os selvagens nascem no ritmo do jogo (1 a cada 1,5 s; nas hunts de grupo, 2 ou 3 a
 * cada 3 s, até o limite da hunt), e o Pokémon usa o golpe pronto que tira mais vida DE VERDADE (o que sobra é perdido).
 * Devolve { kill: segundos por selvagem, fight: segundos lutando por selvagem, self: vida perdida por si mesmo, por minuto (0 a 1) }.
 */
function simulate(mon, h, { seconds = 1200, seed = 7 } = {}) {
  const me = fighter(mon);
  if (!me) return null;
  const moves = [...mon.moves].sort((a, b) => a - b).map(move).filter(usable); // a ordem não muda o resultado
  if (!moves.length) return null;
  const rnd = rng(seed);
  const cap = packSize(h.recLv);
  const group = cap >= 4;
  // Overheat, Superpower, Hammer Arm…: mudam o próprio Atq, Atq.E ou Vel por alguns segundos.
  const own = [[1, 0, 0], [3, 0, 0], [5, 0, 0]]; // [status, nível, até quando]
  const changes = moves.some((m) => m.own);
  const staged = (v, n) => Math.floor(n >= 0 ? (v * (2 + n)) / 2 : (v * 2) / (2 - n));
  const base = me.stats;
  const weight = h.slots.reduce((s, x) => s + x[3], 0);
  const kinds = new Map();
  const spawn = () => {
    let r = rnd() * weight;
    const s = h.slots.find((x) => (r -= x[3]) <= 0) || h.slots[0];
    const lv = realLv(h.region, s[1] + Math.floor(rnd() * (s[2] - s[1] + 1)));
    const id = `${s[0]}:${lv}`;
    let k = kinds.get(id);
    if (!k) {
      k = wildOf(h, s, lv);
      // valor médio de cada golpe contra ele, para escolher o golpe
      k.avg = moves.map((m) => [1, 2].map((t) => damage(m, me, k, { targets: t }) * accuracy(m)
        * (m.effect === 'EFFECT_MULTI_HIT' ? 3 : m.effect === 'EFFECT_DOUBLE_HIT' || m.effect === 'EFFECT_TWINEEDLE' ? 2 : 1)));
      kinds.set(id, k);
    }
    return { k, hp: k.stats[0] };
  };
  const ready = moves.map(() => 0);
  let alive = [];
  let next = 0;
  let t = 0;
  let kills = 0;
  let busy = 0;
  let self = 0;
  const end = seconds * 1000;
  while (t < end) {
    for (; next <= t; next += group ? 3000 : 1500) {
      for (let n = group ? 2 + (rnd() < 0.5) : 1; n > 0 && alive.length < cap; n--) alive.push(spawn());
    }
    if (!alive.length) { t = next; continue; }
    let best = -1;
    let bestV = 0;
    for (let i = 0; i < moves.length; i++) {
      if (ready[i] > t) continue;
      const many = moves[i].area && alive.length > 1;
      let v = Math.min(alive[0].hp, alive[0].k.avg[i][many ? 1 : 0]);
      if (many) for (let j = 1; j < alive.length; j++) v += 0.65 * Math.min(alive[j].hp, alive[j].k.avg[i][1]);
      if (v > bestV) { bestV = v; best = i; }
    }
    if (best < 0) {
      const wait = Math.min(...ready.filter((r) => r > t));
      if (!Number.isFinite(wait)) return null; // nenhum golpe acerta este tipo
      busy += wait - t;
      t = wait;
      continue;
    }
    const m = moves[best];
    if (changes) {
      me.stats = [...base];
      for (const o of own) { if (o[2] <= t) o[1] = 0; me.stats[o[0]] = staged(base[o[0]], o[1]); }
    }
    const g = gcd(me.stats[5], me.lv);
    const many = m.area && alive.length > 1;
    const roll = m.key === 'MAGNITUDE' ? rnd() : 0;
    const power = m.key === 'MAGNITUDE' ? MAG.find(([p]) => roll < p)[1] : m.power;
    const hits = m.effect === 'EFFECT_MULTI_HIT' ? HITS[Math.floor(rnd() * 8)] : m.effect === 'EFFECT_DOUBLE_HIT' || m.effect === 'EFFECT_TWINEEDLE' ? 2 : 1;
    let dealt = 0;
    alive.forEach((w, j) => {
      if (j && (!many || rnd() > 0.65)) return;
      if (rnd() > accuracy(m)) return;
      const d = hits * damage(m, me, w.k, { rand: 85 + Math.floor(rnd() * 16), crit: rnd() < critRate(m), targets: many ? 2 : 1, power });
      dealt += Math.min(d, w.hp);
      w.hp -= d;
    });
    if (m.own && dealt && rnd() * 100 < m.own[0]) {
      own.forEach((o, k) => { const n = m.own[2 + k]; if (n) { o[1] = clamp(-6, 6, o[1] + n); o[2] = t + m.own[1]; } });
    }
    self += dealt * (RECOIL[m.effect] || 0);
    const lock = Math.max(g, m.cast) + (m.effect === 'EFFECT_RECHARGE' ? 1500 : 0);
    ready[best] = t + Math.max(g, m.cd);
    t += lock;
    busy += lock;
    const left = alive.filter((w) => w.hp > 0);
    kills += alive.length - left.length;
    alive = left;
  }
  if (!kills) return null;
  return { kill: t / 1000 / kills, fight: busy / 1000 / kills, self: Math.max(0, self) / base[0] / (t / 60000) };
}

/** Os golpes de ataque que ele pode ter agora, e de onde vêm: 'atual', 'nivel' ou 'tm' (precisa do item). */
function moveOptions(mon, { tms = false } = {}) {
  const sp = species(mon.dex);
  const from = new Map();
  if (!sp) return from;
  const add = (id, how) => { const m = move(id); if (usable(m) && !from.has(+id)) from.set(+id, how); };
  for (const id of mon.moves) add(id, 'atual');
  for (const id of mon.tmMoves || []) add(id, 'nivel');
  for (const [lv, id] of sp.learn) if (lv <= mon.lv) add(id, 'nivel');
  if (tms) for (const [id, items] of Object.entries(DATA.tm)) if (items.some(([, dex]) => dex.includes(mon.dex))) add(id, 'tm');
  return from;
}

function combos(list, n = 4) {
  if (list.length <= n) return [list];
  const out = [];
  const go = (k, a) => {
    if (a.length === n) { out.push(a); return; }
    for (let i = k; i <= list.length - (n - a.length); i++) go(i + 1, [...a, list[i]]);
  };
  go(0, []);
  return out;
}

/**
 * Os melhores conjuntos de golpes numa hunt. `real` é o tempo por selvagem medido nela com os golpes de agora: a diferença
 * entre o medido e o simulado (andar, esperar) entra igual em todos os conjuntos.
 */
function bestMoves(mon, h, { tms = false, real = null, extra = null, top = 3 } = {}) {
  const from = moveOptions(mon, { tms });
  const now = simulate(mon, h, { seconds: 3600 });
  const me = fighter(mon);
  if (!me || !from.size) return null;
  // Fica com os golpes que mais tiram vida nesta hunt: os que sobram nunca entrariam.
  const wild = h.slots.map((s) => {
    const sp = species(s[0]);
    const lv = realLv(h.region, Math.round((s[1] + s[2]) / 2));
    return { w: s[3], lv, types: sp.types, stats: stats(sp, lv, [15, 15, 15, 15, 15, 15], 0) };
  });
  const group = packSize(h.recLv) >= 4;
  const value = (id) => {
    const m = move(id);
    const n = m.effect === 'EFFECT_MULTI_HIT' ? 3 : m.effect === 'EFFECT_DOUBLE_HIT' || m.effect === 'EFFECT_TWINEEDLE' ? 2 : 1;
    const many = group && m.area;
    return wild.reduce((s, w) => s + w.w * Math.min(w.stats[0], n * damage(m, me, w, { targets: many ? 2 : 1 }) * accuracy(m)) * (many ? 1.9 : 1), 0) / (1 + m.cd / 12000);
  };
  const pool = [...from.keys()].map((id) => [id, value(id)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 10).map((x) => x[0]);
  if (!pool.length) return null;
  const rank = (a, b) => a.r.kill - b.r.kill || a.r.fight - b.r.fight;
  // Empate no ritmo: vale quem luta menos, se machuca menos e troca menos golpes (a TM custa mais que relembrar).
  const cost = (moves) => moves.reduce((s, id) => s + ({ atual: 0, nivel: 0.004, tm: 0.008 }[from.get(+id)] || 0), 0);
  const score = (x) => (x.r.kill + x.r.fight * 0.02 + x.r.self * 0.02) * (1 + cost(x.moves));
  let list = combos(pool).map((moves) => ({ moves, r: simulate({ ...mon, moves }, h, { seconds: 240 }) })).filter((x) => x.r);
  list = list.sort((a, b) => score(a) - score(b)).slice(0, 10)
    .map((x) => ({ ...x, r: simulate({ ...mon, moves: x.moves }, h, { seconds: 3600 }) })).filter((x) => x.r)
    .sort((a, b) => score(a) - score(b) || rank(a, b)).slice(0, top);
  const gap = real && now ? Math.max(0, real - now.kill) : extra || 0;
  const total = (r) => r.kill + gap;
  const row = (moves, r) => ({
    moves: moves.map((id) => ({ id: +id, name: moveName(id), type: move(id)?.type || '', from: from.get(+id) || 'atual', counted: from.has(+id) })),
    kill: total(r), perHour: 3600 / total(r), fight: r.fight, self: r.self,
    gain: now ? total(now) / total(r) - 1 : null, faster: now ? 1 - r.fight / now.fight : null,
  });
  return { now: now && row(mon.moves, now), best: list.map((x) => row(x.moves, x.r)), measured: !!(real && now), tried: combos(pool).length };
}

/** O nível em que o Pokémon para de ganhar XP: 100, ou mais com Doce Dourado ou Semente de Arceus. */
const maxLv = (mon) => (mon.arceusSeed ? 1000 : mon.goldenCandy ? 300 : 100);

/** Bônus de XP de Pokémon com nível abaixo do treinador: 10% a cada 10 níveis, até 200%. */
const veteran = (trainerLv, lv) => Math.min(2, Math.floor(Math.max(0, trainerLv - lv) / 10) * 0.1);

/**
 * O rendimento de um Pokémon numa hunt, com os golpes de agora. `gap`: segundos a mais por selvagem (andar, esperar);
 * `real`: segundos por selvagem medidos; `boost`: bônus de XP da conta. `hurt` é a vida perdida a cada selvagem.
 */
function rate(mon, h, { gap = 0, real = null, boost = 1, seconds = 240, trainerLv = 40 } = {}) {
  const r = simulate(mon, h, { seconds });
  if (!r) return null;
  const kill = real || r.kill + gap;
  const hurt = hurtRate(mon, h) * kill + (r.self * kill) / 60;
  // Gasto com poções: o preço por ponto de vida da melhor poção que o treinador pode comprar, com a sobra que o jogo estima.
  const price = trainerLv < 20 ? 1.5 : trainerLv < 40 ? 4 / 3 : 1.2;
  const healHour = (3600 / kill) * hurt * fighter(mon).stats[0] * price * 1.3;
  const perHour = 3600 / kill;
  return {
    h, kill, perHour, xpHour: perHour * h.xpKill * boost, hurt, healHour, real: !!real,
    moneyHour: perHour * h.loot - healHour, // vendendo os drops na loja, já sem o gasto com cura
    shinyHour: perHour * h.shiny, // quantos aparecem, sem os bônus de shiny da conta
  };
}

// O passe que cada região pede. Em Kanto, Johto, Hoenn e Sinnoh, cada hunt pede também uma insígnia.
const PASS = { johto: 'johto-pass', hoenn: 'hoenn-pass', boreal: 'sinnoh-pass', outland: 'outland-pass', frontier: 'frontier-pass' };
const WITH_BADGES = new Set(['kanto', 'johto', 'hoenn', 'boreal']);
/** A conta pode caçar aqui? 'sim', 'nao' ou 'talvez' (a região pede algo que o deck não lê). */
function canHunt(h, access, trainerLv) {
  if (h.minLv && (trainerLv || 0) < h.minLv) return 'nao';
  if (!access) return 'talvez';
  const badges = access.badges[h.region] || [];
  const pass = !PASS[h.region] || badges.length > 0 || access.passes.includes(PASS[h.region]);
  if (!pass) return access.bag ? 'nao' : 'talvez';
  if (!WITH_BADGES.has(h.region)) return 'talvez';
  return !h.badge || badges.includes(h.badge) ? 'sim' : 'nao';
}

/**
 * Farm de shiny: para cada espécie da hunt, de quanto em quanto tempo aparece um shiny dela e quanto leva até capturar com
 * AFK Ball, uma bola por shiny que aparece. `r` é o resultado de rate(). As bolas saem da calculadora de captura do jogo.
 */
function shinies(r, vip = true) {
  if (!r || !r.h.shiny || r.h.region === 'outland') return []; // na Outland o shiny é de espécie sorteada
  const total = r.h.slots.reduce((s, x) => s + x[3], 0);
  const share = new Map();
  for (const s of r.h.slots) share.set(s[0], (share.get(s[0]) || 0) + s[3] / total);
  return [...share].filter(([dex]) => DATA.catch[dex]).map(([dex, w]) => {
    const [mean, max, plain] = DATA.catch[dex];
    const seen = 1 / (r.shinyHour * w); // horas entre um e outro
    const balls = vip ? mean : plain;
    return { dex, r, seen, balls, hours: seen * balls, max: vip ? seen * max : null };
  });
}

const moveName = (id) => (DATA.moves[id] ? DATA.moves[id][0] : DATA.other[id]) || `Golpe ${id}`;

const api = { use: (d) => { DATA = d; }, maxLv, moveName, usable, hurtRate, veteran, rate, shinies, canHunt, species, move, hunt, hunts, stats, damage, accuracy, critRate, gcd, packSize, realLv, typeMult, simulate, moveOptions, bestMoves, fighter };
if (typeof module === 'object') module.exports = api; else globalThis.analysisCalc = api;
})();
