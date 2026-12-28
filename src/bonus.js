// O bônus das lives (só Twitch): a tabela do próprio jogo, o baú de pontos e o resgate, feitos na página da live que
// está tocando, nos mesmos botões que a pessoa usaria. Desligado de fábrica: automatizar pontos pode dar punição na
// Twitch, e a pessoa confirma isso ao ligar. O deck não finge espectador: sem a live tocando, não há baú nem ponto.

const KINDS = ['xp', 'loot', 'capture'];
const HOURS = [1, 3, 5, 10];
const NAMES = { xp: 'XP', loot: 'Drop', capture: 'Captura' };
const MAX_MS = 48 * 3600000; // o jogo guarda até 48 h de cada bônus
const COST = {
  loot: { 1: 200, 3: 550, 5: 900, 10: 1700 },
  xp: { 1: 300, 3: 800, 5: 1300, 10: 2500 },
  capture: { 1: 450, 3: 1250, 5: 2000, 10: 3800 },
};

/** O título exato da recompensa no canal: é por ele que o deck acha a certa e nunca clica em outra. */
const rewardTitle = (kind, hours) => `pokeAFK +10% ${NAMES[kind]} · ${hours}h`;

/** "1.234", "1,234", "12,3 mil", "12.3K" → número aproximado; null se não deu para ler. */
function parseBalance(text) {
  const m = /([\d.,\s]*\d)\s*(mil|mi|k|m)?/i.exec(String(text || '').replace(/\u00a0/g, ' '));
  if (!m) return null;
  const unit = (m[2] || '').toLowerCase();
  if (!unit) return Number(m[1].replace(/\D/g, ''));
  const n = Number(m[1].replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * (unit === 'mi' || unit === 'm' ? 1e6 : 1e3)) : null;
}

/** O próximo bônus a resgatar numa conta: só o que falta menos de 1 h para acabar, e que os pontos pagam. */
function nextRedeem({ rules, until, balance, now, blocked }) {
  for (const kind of KINDS) {
    const hours = rules[kind];
    if (!HOURS.includes(hours) || (blocked && blocked(kind))) continue;
    const left = Math.max(0, (until[kind] || 0) - now);
    if (left > 3600000 || left + hours * 3600000 > MAX_MS) continue;
    if (balance === null || balance < COST[kind][hours]) continue;
    return { kind, hours, cost: COST[kind][hours], title: rewardTitle(kind, hours) };
  }
  return null;
}

/** Roda na página da live: como ela está e, se pedido, o clique no baú de pontos. */
const pollScript = (chest) => `(() => {
  const q = (s) => document.querySelector(s);
  const vids = [...document.querySelectorAll('video')];
  const out = {
    path: location.pathname,
    time: vids.reduce((s, v) => s + (v.currentTime || 0), 0),
    playing: vids.some((v) => !v.paused && v.readyState > 1),
    height: Math.max(0, ...vids.map((v) => v.videoHeight)),
    logged: q('[data-a-target="login-button"], [data-testid="login"]') ? false : (q('[data-a-target="user-menu-toggle"]') ? true : null),
    gate: !!q('[data-a-target*="content-classification-gate"]'),
    balance: (q('[data-test-selector="copo-balance-string"]') || {}).textContent || '',
    chest: false,
  };
  if (out.playing) out.gate = false;
  if (${!!chest}) {
    const icon = q('.claimable-bonus__icon');
    const b = icon && icon.closest('button');
    if (b && !b.disabled) { b.click(); out.chest = true; }
  }
  return out;
})()`;

/**
 * Roda na página da live: abre as recompensas do canal, acha a do título exato e resgata. Devolve o que aconteceu;
 * só há clique de compra se o título, o preço e o botão conferem.
 */
const redeemScript = (title, cost) => `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms) => { for (let t = 0; t < ms; t += 200) { const r = fn(); if (r) return r; await wait(200); } return null; };
  const norm = (s) => String(s || '').toLowerCase().replace(/\\s+/g, ' ').trim();
  const price = ${parseBalance.toString()};
  const want = norm(${JSON.stringify(title)});
  const summary = () => document.querySelector('[data-test-selector="community-points-summary"]');
  const list = () => document.querySelector('.rewards-list');
  const opener = () => { const s = summary(); return s && [...s.querySelectorAll('button')].find((b) => !b.querySelector('.claimable-bonus__icon')); };
  const spend = () => { const r = document.querySelector('[data-test-selector="RequiredPoints"]'); return r && r.closest('button'); };
  const balance = () => (document.querySelector('[data-test-selector="copo-balance-string"]') || {}).textContent || '';
  const close = async () => { const b = opener(); if (b && (list() || spend())) { b.click(); await wait(400); } };
  if (!opener()) return { state: 'sem-pontos-na-pagina' };
  if (list() || spend()) await close();
  opener().click();
  if (!await until(list, 6000)) { await close(); return { state: 'nao-abriu' }; }
  const tile = await until(() => [...document.querySelectorAll('.rewards-list [class*="rewardListItem"], .rewards-list .reward-list-item')].find((e) => norm(e.textContent).includes(want)), 4000);
  if (!tile) { await close(); return { state: 'nao-achei' }; }
  const open = tile.querySelector('button');
  if (!open || open.disabled) { await close(); return { state: 'indisponivel' }; }
  open.click();
  const buy = await until(spend, 5000);
  if (!buy) { await close(); return { state: 'indisponivel' }; }
  let box = buy;
  while (box.parentElement && !norm(box.textContent).includes(want) && box.parentElement !== document.body) box = box.parentElement;
  if (!norm(box.textContent).includes(want)) { await close(); return { state: 'titulo-diferente' }; }
  if (price(buy.textContent) !== ${Number(cost)}) { await close(); return { state: 'preco-diferente', texto: buy.textContent.slice(0, 40) }; }
  if (box.querySelector('textarea')) { await close(); return { state: 'pede-texto' }; }
  if (buy.disabled) { await close(); return { state: 'sem-saldo' }; }
  const before = balance();
  buy.click();
  const done = await until(() => !spend() || balance() !== before, 8000);
  await close();
  return { state: done ? 'ok' : 'sem-confirmacao' };
})()`;

const REDEEM_TEXT = {
  'ok': 'resgatado',
  'sem-confirmacao': 'cliquei, mas a Twitch não confirmou; confira na live',
  'sem-pontos-na-pagina': 'os pontos do canal não apareceram na página',
  'nao-abriu': 'as recompensas não abriram; abra uma vez na página da live',
  'nao-achei': 'este canal não tem essa recompensa',
  'indisponivel': 'a recompensa não está disponível agora',
  'titulo-diferente': 'a recompensa aberta não era a certa; não resgatei',
  'preco-diferente': 'o preço no canal é outro; não resgatei',
  'pede-texto': 'a recompensa pede um texto; resgate na página da live',
  'sem-saldo': 'faltam pontos',
};

module.exports = { KINDS, HOURS, NAMES, COST, MAX_MS, rewardTitle, parseBalance, nextRedeem, pollScript, redeemScript, REDEEM_TEXT };
