// O bônus das lives (Twitch e Kick): a tabela do próprio jogo, o baú de pontos (só Twitch) e o resgate, feitos nos mesmos
// botões que a pessoa usaria, na página da live que está tocando ou na do chat do canal (ver visits.js). Desligado de
// fábrica: automatizar pontos pode dar punição, e a pessoa confirma isso ao ligar. O deck não finge espectador: sem a
// live tocando, não há baú nem ponto novo.

const KINDS = ['xp', 'loot', 'capture'];
const HOURS = [1, 3, 5, 10];
const NAMES = { xp: 'XP', loot: 'Drop', capture: 'Captura' };
const MAX_MS = 48 * 3600000; // o jogo guarda até 48 h de cada bônus
const COST = {
  twitch: {
    loot: { 1: 200, 3: 550, 5: 900, 10: 1700 },
    xp: { 1: 300, 3: 800, 5: 1300, 10: 2500 },
    capture: { 1: 450, 3: 1250, 5: 2000, 10: 3800 },
  },
  kick: {
    loot: { 1: 110, 3: 300, 5: 500, 10: 950 },
    xp: { 1: 170, 3: 450, 5: 700, 10: 1400 },
    capture: { 1: 250, 3: 700, 5: 1100, 10: 2100 },
  },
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

/** Os bônus que uma conta precisa agora: os escolhidos que acabaram ou que acabam em menos de 1 h, o mais urgente antes. */
function wanted({ rules, until, now, blocked }) {
  const left = (kind) => Math.max(0, (until[kind] || 0) - now);
  return KINDS.filter((kind) => HOURS.includes(rules[kind]) && !(blocked && blocked(kind))
    && left(kind) <= 3600000 && left(kind) + rules[kind] * 3600000 <= MAX_MS).sort((a, b) => left(a) - left(b));
}

/** O próximo bônus a resgatar num canal: um dos que a conta precisa e que os pontos de lá pagam. */
function nextRedeem({ platform, rules, until, balance, now, blocked }) {
  if (balance === null || !COST[platform]) return null;
  for (const kind of wanted({ rules, until, now, blocked })) {
    const hours = rules[kind];
    const cost = COST[platform][kind][hours];
    if (balance >= cost) return { kind, hours, cost, title: rewardTitle(kind, hours) };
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
    // Só o vídeo que toca e ocupa mais espaço: a Kick guarda outros, escondidos, em qualidade maior.
    height: (vids.filter((v) => !v.paused && v.readyState > 1).map((v) => ({ h: v.videoHeight, a: v.clientWidth * v.clientHeight }))
      .sort((a, b) => b.a - a.a)[0] || { h: 0 }).h,
    logged: q('[data-a-target="login-button"], [data-testid="login"]') ? false : (q('[data-a-target="user-menu-toggle"]') ? true : null),
    gate: !!q('[data-a-target*="content-classification-gate"]'),
    balance: (q('[data-test-selector="copo-balance-string"]') || {}).textContent
      || (q('[data-testid="channel-points-value"] [title]') || { title: '' }).title // o valor exato; o texto vem "1,2 mil"
      || (q('[data-testid="channel-points-value"]') || {}).textContent || '',
    chest: false,
  };
  if (out.logged === null && q('[data-testid="channel-points-button"]')) out.logged = true; // na Kick, o botão só existe com login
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

/** O mesmo na Kick: o painel de pontos do canal, a recompensa do título exato e o botão de resgatar dela. */
const kickRedeemScript = (title, cost) => `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms) => { for (let t = 0; t < ms; t += 200) { const r = fn(); if (r) return r; await wait(200); } return null; };
  const norm = (s) => String(s || '').toLowerCase().replace(/\\s+/g, ' ').trim();
  const want = norm(${JSON.stringify(title)});
  const opener = () => document.querySelector('[data-testid="channel-points-button"]');
  const panel = () => document.querySelector('#rewards-panel');
  const titled = (e) => [...e.querySelectorAll('[title]')].some((x) => norm(x.getAttribute('title')) === want);
  const tiles = () => (panel() ? [...panel().querySelectorAll('button')].filter((b) => !b.closest('form') && b.querySelector('p[title]')) : []);
  const form = () => panel() && panel().querySelector('form');
  // A Kick escreve cada número com o valor exato no title: <span title="1100">1.100</span>.
  const priced = (e) => [...e.querySelectorAll('span[title]')].some((x) => x.getAttribute('title') === '${Number(cost)}');
  const balance = () => (document.querySelector('[data-testid="channel-points-value"]') || {}).textContent || '';
  const close = async () => { if (opener() && (tiles().length || form())) { opener().click(); await wait(700); } };
  if (!opener()) return { state: 'sem-pontos-na-pagina' };
  if (form()) await close();
  if (!tiles().length) opener().click();
  if (!await until(() => tiles().length, 8000)) return { state: panel() ? 'nao-achei' : 'nao-abriu' };
  const tile = tiles().find(titled);
  if (!tile) { await close(); return { state: 'nao-achei' }; }
  if (!priced(tile)) { await close(); return { state: 'preco-diferente' }; }
  tile.click();
  const box = await until(form, 5000);
  if (!box) { await close(); return { state: 'indisponivel' }; }
  if (!titled(panel())) { await close(); return { state: 'titulo-diferente' }; }
  if (!priced(box)) { await close(); return { state: 'preco-diferente' }; }
  if (box.querySelector('textarea, input:not([type="hidden"])')) { await close(); return { state: 'pede-texto' }; }
  const buy = box.querySelector('button[type="submit"]');
  // Sem pontos, o botão vira "faltam N pontos": com número no texto, não é o de resgatar.
  if (!buy || buy.disabled || /\\d/.test(buy.textContent)) { await close(); return { state: 'sem-saldo' }; }
  const before = balance();
  buy.click();
  // Deu certo: a Kick fecha o painel sozinha e tira os pontos. Se der errado, o painel fica aberto.
  const done = await until(() => balance() !== before || (!form() && !buy.isConnected), 10000);
  const ok = !!done;
  await close();
  return { state: ok ? 'ok' : 'sem-confirmacao' };
})()`;

/** O resgate certo para cada site. */
const redeemFor = (platform, job) => (platform === 'kick' ? kickRedeemScript : redeemScript)(job.title, job.cost);

const REDEEM_TEXT = {
  'ok': 'resgatado',
  'sem-confirmacao': 'cliquei, mas o site não confirmou; confira na live',
  'sem-pontos-na-pagina': 'os pontos do canal não apareceram na página',
  'nao-abriu': 'as recompensas não abriram; abra uma vez na página da live',
  'nao-achei': 'este canal não tem essa recompensa',
  'indisponivel': 'a recompensa não está disponível agora',
  'titulo-diferente': 'a recompensa aberta não era a certa; não resgatei',
  'preco-diferente': 'o preço no canal é outro; não resgatei',
  'pede-texto': 'a recompensa pede um texto; resgate na página da live',
  'sem-saldo': 'faltam pontos',
};

module.exports = { KINDS, HOURS, NAMES, COST, MAX_MS, rewardTitle, parseBalance, wanted, nextRedeem, pollScript, redeemFor, REDEEM_TEXT };
