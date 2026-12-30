// A tela de Lives. As páginas das lives ficam por cima dos quadros .view; aqui só se diz onde elas vão.
const $ = (s) => document.querySelector(s);
const SITE = { twitch: 'Twitch', kick: 'Kick' };
const KINDS = { xp: 'XP', loot: 'Drop', capture: 'Captura' };
const COST = {
  twitch: { xp: { 1: 300, 3: 800, 5: 1300, 10: 2500 }, loot: { 1: 200, 3: 550, 5: 900, 10: 1700 }, capture: { 1: 450, 3: 1250, 5: 2000, 10: 3800 } },
  kick: { xp: { 1: 170, 3: 450, 5: 700, 10: 1400 }, loot: { 1: 110, 3: 300, 5: 500, 10: 950 }, capture: { 1: 250, 3: 700, 5: 1100, 10: 2100 } },
};
let tab = 'twitch';
let d = null;

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const btn = (text, title, fn, cls) => {
  const b = el('button', cls, text);
  b.title = title;
  b.addEventListener('click', fn);
  return b;
};
const num = (n) => n.toLocaleString('pt-BR');
const keyOf = (p) => `${p.platform}:${p.login.toLowerCase()}`;
const act = (type, msg) => lives.send(type, msg);

function renderTop() {
  $('#accounts').replaceChildren(...d.names.map((name, i) => {
    const on = d.slots[i].filter(Boolean);
    const b = btn('', d.off[i] ? 'Conta desligada no deck' : 'Mostrar as lives desta conta', () => act('select', { i }), i === d.selected ? 'on' : '');
    b.append(el('b', '', name), el('small', '', d.off[i] ? 'desligada' : on.length ? Object.entries(SITE).map(([p, n]) => [on.filter((s) => s.platform === p).length, n]).filter(([c]) => c).map(([c, n]) => `${c} ${n}`).join(' + ') : 'sem live'));
    return b;
  }));
  $('#eco').classList.toggle('on', d.eco);
  $('#noAds').classList.toggle('on', d.noAds);
  $('#pause').textContent = d.paused ? 'Continuar' : 'Pausar tudo';
  $('#pause').classList.toggle('on', d.paused);
  $('#chest').classList.toggle('on', d.chest);
  $('#redeem').classList.toggle('on', d.redeem);
  for (const id of ['kick', 'elsewhere']) { $(`#${id}`).classList.toggle('on', d[id]); $(`#${id}`).disabled = !d.redeem; }
  $('#auto').textContent = d.auto[d.selected] ? 'Ligada nesta conta' : 'Desligada nesta conta';
  $('#auto').classList.toggle('on', d.auto[d.selected]);
}

function renderQueue() {
  const by = new Map((d.partners || []).map((p) => [keyOf(p), p]));
  $('#queue').replaceChildren(...(d.queue.length ? d.queue.map((key, n) => {
    const p = by.get(key);
    const [platform, login] = key.split(':');
    const row = el('div', `row ${p && p.live ? 'live' : 'offline'}`);
    row.append(el('span', 'dot'), el('span', 'name', p ? p.login : login));
    if (platform === 'kick') row.append(el('small', '', 'Kick'));
    const up = btn('▲', 'Subir na fila', () => act('queue-move', { key, up: true }), 'icon');
    const down = btn('▼', 'Descer na fila', () => act('queue-move', { key, up: false }), 'icon');
    up.disabled = n === 0;
    down.disabled = n === d.queue.length - 1;
    row.append(up, down, btn('✕', 'Tirar da fila', () => act('queue-remove', { key }), 'icon'));
    return row;
  }) : [el('p', 'empty', 'Vazia. Use o + ao lado de um parceiro.')]));
}

function renderPartners() {
  const mine = (d.partners || []).filter((p) => p.platform === tab);
  for (const b of document.querySelectorAll('#tabs button')) {
    const n = (d.partners || []).filter((p) => p.platform === b.dataset.tab && p.live).length;
    b.classList.toggle('on', b.dataset.tab === tab);
    b.textContent = `${SITE[b.dataset.tab]} ${d.partners ? n : ''}`;
  }
  const rows = mine.map((p) => {
    const row = el('div', `row ${p.live ? 'live' : 'offline'}`);
    row.append(el('span', 'dot'), el('span', 'name', p.login));
    if (p.live) row.append(el('small', '', num(p.viewers)));
    const key = keyOf(p);
    if (!d.queue.includes(key)) row.append(btn('+', 'Pôr na fila', () => act('queue-add', { key }), 'icon'));
    if (p.live) {
      const open = btn('▶', `Abrir na ${d.names[d.selected]}`, () => act('open', { i: d.selected, platform: p.platform, login: p.login }), 'icon');
      open.disabled = d.off[d.selected];
      row.append(open, btn('↗', 'Abrir no navegador', () => act('browser', { platform: p.platform, login: p.login }), 'icon'));
    }
    return row;
  });
  $('#partners').replaceChildren(...(rows.length ? rows : [el('p', 'empty', d.partners ? `Nenhum parceiro na ${SITE[tab]}.` : d.message || 'Carregando…')]));
}

function renderSlots() {
  const pair = d.slots[d.selected];
  const page = pair.findIndex((s) => s && s.page);
  document.body.classList.toggle('page', page >= 0);
  document.querySelectorAll('.slot').forEach((box, k) => {
    const s = pair[k];
    box.classList.toggle('gone', page >= 0 && page !== k);
    const bar = box.querySelector('.bar');
    const view = box.querySelector('.view');
    if (!s) {
      bar.replaceChildren(el('span', 'name', `${k < 2 ? 'Twitch' : 'Kick'} ${(k % 2) + 1}`));
      view.textContent = d.off[d.selected] ? 'Ligue esta conta no deck para abrir lives nela.' : `Escolha um parceiro da ${k < 2 ? 'Twitch' : 'Kick'} e clique em ▶, ou ligue a fila.`;
      return;
    }
    const i = d.selected;
    const who = el('span', 'name', s.login);
    who.append(el('small', '', ` ${s.status}${s.points !== null ? ` · ${num(s.points)} pontos` : ''}`));
    bar.replaceChildren(
      who,
      btn(s.sound ? 'Som ligado' : 'Mudo', 'Ligar ou desligar o som', () => act('sound', { i, k }), s.sound ? 'on' : ''),
      btn(s.page ? 'Só o vídeo' : 'Página', 'A página inteira, com login, chat e recompensas', () => act('page', { i, k }), s.page ? 'on' : ''),
      btn('⟳', 'Recarregar a live', () => act('reload', { i, k }), 'icon'),
      btn('✕', 'Fechar a live (desliga a fila nesta conta)', () => act('close', { i, k }), 'icon'),
    );
    view.textContent = d.paused ? 'Pausada' : s.status;
  });
}

function left(ms) {
  const m = Math.round((ms - Date.now()) / 60000);
  return m <= 0 ? '' : m >= 60 ? `faltam ${Math.floor(m / 60)}h ${m % 60}min` : `faltam ${m} min`;
}

function linkText(links) {
  const on = Object.keys(SITE).filter((p) => links[p] && (p === 'twitch' || d.kick)).map((p) => `${SITE[p]} (${links[p]})`);
  return on.length ? `Resgata com ${on.join(' e ')}. Renova quando falta menos de 1 hora.`
    : `Sem ${d.kick ? 'Twitch nem Kick' : 'Twitch'} vinculada: vincule no painel de lives do jogo. Sem isso, o deck não resgata.`;
}

/** Como está a verificação dos canais que não estão abertos. */
function checkText(c) {
  if (!d.redeem || !d.elsewhere || !c || !c.total) return '';
  const best = c.best ? ` Maior saldo: ${num(c.best.n)} em ${c.best.key.split(':')[1]} (${SITE[c.best.key.split(':')[0]]}).` : '';
  return ` Outros canais: ${c.seen} de ${c.total} verificados${c.now ? `, vendo ${c.now} agora` : ''}.${best}`;
}

let rulesKey = '';
function renderRules() {
  const i = d.selected;
  $('#rulesTitle').textContent = `Resgates da ${d.names[i]}`;
  const key = JSON.stringify([i, d.kick, d.rules[i], Object.values(d.until[i]).map(left)]);
  if (key !== rulesKey) { // não refaz com o menu aberto
    rulesKey = key;
    $('#rules').replaceChildren(...Object.entries(KINDS).map(([kind, name]) => {
      const row = el('label', 'rule');
      const sel = el('select');
      sel.append(new Option('não resgatar', 0), ...[1, 3, 5, 10].map((h) => new Option(`${h}h · ${num(COST.twitch[kind][h])}${d.kick ? ` (Kick ${num(COST.kick[kind][h])})` : ''} pts`, h)));
      sel.value = d.rules[i][kind];
      sel.addEventListener('change', () => act('rule', { i, kind, hours: Number(sel.value) }));
      row.append(el('b', '', `+10% ${name}`), sel, el('small', '', left(d.until[i][kind])));
      return row;
    }));
  }
  const a = d.accounts && d.accounts[i];
  $('#linked').textContent = !a ? '' : a.state !== 'ok' ? 'Entre no jogo nesta conta para receber o bônus.'
    : linkText(a.links) + checkText(d.checks[i]);
}

function renderLog() {
  $('#log').replaceChildren(...(d.log.length ? d.log.map((x) => {
    const row = el('div', 'entry');
    row.append(el('small', '', `${new Date(x.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${x.who ? ` · ${x.who}` : ''}`), el('span', '', x.text));
    return row;
  }) : [el('p', 'empty', 'Baús e resgates aparecem aqui.')]));
}

let lastRects = '';
function sendRects() {
  const of = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
  const c = of($('#center'));
  const bar = 34;
  const w = (c.width - 8) / 2;
  const h = (c.height - 8) / 2;
  const at = (x, y, width, height) => ({ x: c.x + x, y: c.y + y + bar, width, height: height - bar });
  const m = { rects: [at(0, 0, w, h), at(w + 8, 0, w, h), at(0, h + 8, w, h), at(w + 8, h + 8, w, h), at(0, 0, c.width, c.height)] };
  const key = JSON.stringify(m);
  if (key === lastRects) return;
  lastRects = key;
  act('layout', m);
}

function render() {
  if (!d || !d.names) return;
  renderTop();
  renderQueue();
  renderPartners();
  renderSlots();
  renderRules();
  renderLog();
  sendRects();
}

document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(); }));
for (const id of ['eco', 'noAds', 'pause', 'chest', 'redeem', 'kick', 'elsewhere']) $(`#${id}`).addEventListener('click', () => act(id));
$('#game').addEventListener('click', () => act('game'));
$('#closeAll').addEventListener('click', () => act('close-all'));
$('#auto').addEventListener('click', () => act('auto', { i: d.selected }));
$('#refresh').addEventListener('click', () => lives.refresh());
// As colunas do lado recolhem para as lives ocuparem o espaço. O deck lembra como ficaram.
for (const [id, cls] of [['showLeft', 'no-left'], ['showRight', 'no-right']]) {
  const set = (closed) => {
    document.body.classList.toggle(cls, closed);
    $(`#${id}`).classList.toggle('on', !closed);
    $(`#${id}`).setAttribute('aria-expanded', String(!closed));
  };
  set(localStorage.getItem(cls) === '1');
  $(`#${id}`).addEventListener('click', () => {
    const closed = !document.body.classList.contains(cls);
    localStorage.setItem(cls, closed ? '1' : '0');
    set(closed);
  });
}
new ResizeObserver(sendRects).observe($('#center'));
lives.onData((x) => { d = x; render(); });
lives.refresh();
