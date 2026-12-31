// Tira dos arquivos do jogo os números que a Análise usa e confere se o cálculo do deck ainda dá igual ao do jogo.
// Uso: node extrai.mjs <pasta do baixa.mjs> <saída.json>. Roda código do jogo: no robô, sem senha nem permissão de escrita no repositório.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { Chunk } from './codigo.mjs';

const [dir, outFile] = process.argv.slice(2);
const { constantes, ...rules } = JSON.parse(fs.readFileSync(new URL('./regras.json', import.meta.url), 'utf8'));
const game = JSON.parse(fs.readFileSync(path.join(dir, 'jogo.json'), 'utf8'));
const finish = (o) => { fs.writeFileSync(outFile, JSON.stringify({ game: game.entry, ...o })); console.log(o.problems.length ? `problemas: ${o.problems.join('; ')}` : 'tudo confere'); process.exit(0); };

// Onde está cada regra
const chunks = game.files.map((f) => new Chunk(f, fs.readFileSync(path.join(dir, f), 'utf8')));
const problems = [];
const where = {};
for (const [nick, r] of Object.entries(rules)) {
  const hits = chunks.flatMap((c) => c.find(r.shallow).map((n) => ({ c, n, same: c.deep(n) === r.deep })));
  const hit = hits.find((h) => h.same) || hits[0];
  if (!hit) problems.push(`regra não encontrada: ${nick}`);
  else if (!hit.same) problems.push(`regra mudou: ${nick}`);
  if (hit) where[nick] = hit;
}
if (Object.keys(where).length < Object.keys(rules).length) finish({ problems });

// Um navegador de mentira, só para o código carregar: nada disso é usado nas contas.
const fake = () => new Proxy(function () {}, {
  get: (_t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : k === Symbol.iterator ? function* () {} : fake()),
  apply: () => fake(), construct: () => fake(), set: () => true,
});
globalThis.window = globalThis;
for (const k of ['document', 'localStorage', 'location', 'sessionStorage', 'matchMedia', 'screen', 'innerHeight', 'innerWidth', 'Image', 'Audio', 'AudioContext',
  'requestAnimationFrame', 'history', 'visualViewport', 'ResizeObserver', 'MutationObserver', 'IntersectionObserver', 'getComputedStyle', 'HTMLElement', 'Element', 'Node']) {
  try { Object.defineProperty(globalThis, k, { value: fake(), configurable: true, writable: true }); } catch { /* já existe */ }
}
EventTarget.prototype.addEventListener = () => {};
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};

const F = {};
const load = (f) => import(pathToFileURL(path.resolve(dir, f)));
const app = chunks.find((c) => c.name === game.app);
const mine = (c) => Object.entries(where).filter(([, h]) => h.c === c).map(([k, h]) => [k, h.n]);
// Os nomes de fora mudam a cada versão: acrescenta os nossos. Primeiro em todos os arquivos, depois carrega.
for (const c of chunks) {
  if (c === app) fs.writeFileSync(path.join(dir, 'recorte.js'), c.extract(Object.fromEntries(mine(c))));
  else if (mine(c).length) fs.writeFileSync(path.join(dir, c.name), `${c.source}\nexport{${mine(c).map(([k, n]) => `${n} as regra_${k}`).join()}};`);
}
for (const c of chunks) {
  if (!mine(c).length) continue;
  const m = await load(c === app ? 'recorte.js' : c.name);
  for (const [k] of mine(c)) F[k] = c === app ? m[k] : m[`regra_${k}`];
}

// As tabelas, achadas pelo que têm dentro
const values = [];
for (const c of chunks) if (c !== app && c.name !== game.entry) for (const v of Object.values(await load(c.name))) if (v && typeof v === 'object') values.push(v);
const table = (what, test) => { const v = values.find((x) => { try { return test(x); } catch { return false; } }); if (!v) finish({ problems: [...problems, `tabela não encontrada: ${what}`] }); return v; };
const mons = table('espécies', (x) => x[76].name === 'Golem' && x[76].base.atk > 0);
const moves = table('golpes', (x) => Object.values(x).find((m) => m.key === 'EARTHQUAKE').power > 0 && x[89].name);
// O jogo guarda mais de uma tabela de tipos (a original e a dele): a prova do dano, no fim, diz qual está valendo.
const isTypes = (x) => { try { return x.fire.grass > 1 && x.water.fire > 1; } catch { return false; } };
table('tipos', isTypes);
const charts = [...new Map(values.filter(isTypes).map((x) => [JSON.stringify(x), x])).values()];
const tms = table('TMs', (x) => { const v = Object.values(x); return v.length > 50 && v.every((t) => t.move > 0 && Array.isArray(t.dex)); });
const consts = table('constantes', (x) => x.shinyOdds > 0 && x.outland);
// Os valores fixos do combate (tempo de andar, escala do dano…), que o calc.js repete.
const combat = createHash('sha256').update(JSON.stringify(consts.combat)).digest('hex').slice(0, 20);
if (process.env.MARCAR) console.log('constantes do combate:', combat);
else if (combat !== constantes) problems.push('regra mudou: constantes do combate');
const places = table('regiões', (x) => x.default && F.atlas(x.default, JSON.parse(fs.readFileSync(path.join(dir, 'world.json'), 'utf8'))).hunts.length > 100);
const atlas = F.atlas(places.default, JSON.parse(fs.readFileSync(path.join(dir, 'world.json'), 'utf8')));

const attack = (i) => !!moves[i] && moves[i].category !== 'status';
const data = { species: {}, moves: {}, hunts: [], types: charts[0], tm: {}, other: {}, catch: {} };
for (const e of Object.values(mons)) {
  if (e.id > 493) continue;
  const b = e.base;
  data.species[e.id] = [e.name, e.types, [b.hp, b.atk, b.def, b.spa, b.spd, b.spe], F.learnset(e).filter((x) => attack(x[1])), e.statsX || 0];
}
for (const m of Object.values(moves)) {
  const a = F.skill(m.id);
  if (!a || m.category === 'status') continue;
  const row = [m.name, m.type, m.category === 'special' ? 1 : 0, m.power, m.accuracy || 0, m.effect, m.key, a.power || 0, a.cd || 0, a.shape || '', a.dodge ? 1 : 0, a.volley || 0, a.cast || 0];
  const own = (Array.isArray(a.effect) ? a.effect : []).find((x) => x.kind === 'stage' && x.on === 'self');
  if (own && (own.stages.atk || own.stages.spa || own.stages.spe)) row.push([own.chance, own.ms, own.stages.atk || 0, own.stages.spa || 0, own.stages.spe || 0]);
  data.moves[m.id] = row;
}
for (const m of Object.values(moves)) if (!data.moves[m.id]) data.other[m.id] = m.name;
for (const [k, v] of Object.entries(tms)) if (attack(v.move)) (data.tm[v.move] ??= []).push([k, v.dex]);
for (const h of atlas.hunts) {
  for (const s of h.slots) {
    if (data.catch[s.dex]) continue;
    const q = { dex: s.dex, ball: 'afk-ball', level: 50, shiny: true };
    const r = F.capture(q);
    if (r) data.catch[s.dex] = [Math.round(r.meanFromZero), r.guaranteedFromZero, Math.round(F.capture({ ...q, luck: false }).meanFromZero)];
  }
  if (h.fish) continue;
  const slots = h.slots.filter((s) => s.on === h.table);
  if (!slots.length || slots.some((s) => !data.species[s.dex])) continue;
  const known = (s) => F.wildMoves(h.id, F.entry(s.dex), F.realLevel(h.region, Math.round((s.lv[0] + s.lv[1]) / 2)), () => 1).filter((i) => attack(i) && moves[i].power > 0);
  data.hunts.push([h.id, h.name, h.region, h.recLv, h.main, slots.map((s) => [s.dex, s.lv[0], s.lv[1], s.w, known(s)]), F.bulk(h.id), Math.round(F.xpKill(h)),
    h.badge || 0, (h.gate || atlas.regions.find((r) => r.id === h.region).gate || {}).level || 0, Math.round(F.loot(h, 163).lootKill * 10) / 10,
    (h.shinyOdds ?? consts.shinyOdds) || (h.anyShiny ?? 0)]);
}

// A prova: as contas do deck, com os dados novos, contra as funções do próprio jogo.
const K = createRequire(import.meta.url)('../../src/analysis/calc.js');
K.use(data);
const pick = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const dexes = Object.keys(data.species);
const list = Object.values(moves).filter((m) => K.move(m.id));
const mon = (bad) => {
  const dex = +dexes[pick(0, dexes.length - 1)];
  const lv = pick(5, 200);
  const ivs = Array.from({ length: 6 }, () => pick(0, 31));
  const nature = pick(0, 24);
  const shiny = Math.random() < 0.2;
  const star = pick(0, 5);
  const lab = Math.random() < 0.5 ? pick(0, 20) : 0;
  const g = F.stats(mons[dex], lv, ivs, nature, shiny, lab, star || undefined);
  const k = K.stats(K.species(dex), lv, ivs, nature, shiny, star, lab);
  if ([g.hp, g.atk, g.def, g.spa, g.spd, g.spe].join() !== k.join()) bad.stats++;
  return { g: { lv, types: mons[dex].types, stats: g }, k: { lv, types: mons[dex].types, stats: k } };
};
function prove(times) {
  const bad = { stats: 0, damage: 0, other: 0 };
  for (let i = 0; i < times; i++) {
    const a = mon(bad);
    const b = mon(bad);
    const m = list[pick(0, list.length - 1)];
    const k = K.move(m.id);
    const how = { crit: Math.random() < 0.3, rand: pick(85, 100), targets: pick(1, 2) };
    if (F.damage(m, a.g, b.g, how) !== K.damage(k, a.k, b.k, how)) bad.damage++;
    if (Math.abs(F.accuracy(m, F.skill(m.id)) - K.accuracy(k)) > 1e-9 || Math.abs(F.crit(m) - K.critRate(k)) > 1e-9 || F.gcd(a.g.stats.spe, a.g.lv) !== K.gcd(a.k.stats[5], a.k.lv)) bad.other++;
  }
  return bad;
}
if (charts.length > 1) {
  data.types = charts.map((t) => { data.types = t; return [prove(8000).damage, t]; }).sort((x, y) => x[0] - y[0])[0][1];
}
let { stats, damage, other } = prove(40000);
for (const h of K.hunts()) if (F.pack(h.recLv) !== K.packSize(h.recLv) || F.realLevel(h.region, h.recLv) !== K.realLv(h.region, h.recLv)) other++;
if (stats) problems.push(`os status não batem em ${stats} de 80000 casos`);
if (damage) problems.push(`o dano não bate em ${damage} de 40000 casos`);
if (other) problems.push(`acerto, crítico, ritmo ou grupo não batem em ${other} casos`);
finish({ problems, data });
