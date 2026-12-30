// A tela de Lives. As páginas das lives ficam por cima dos quadros .view; aqui só se diz onde elas vão.
const $ = (s) => document.querySelector(s);
const SITE = { twitch: 'Twitch', kick: 'Kick' };
const KINDS = { xp: 'XP', loot: 'Drop', capture: 'Captura' };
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
    b.append(el('b', '', name), el('small', '', d.off[i] ? 'desligada' : on.length ? Object.entries(SITE).map(([p, n]) => [on.filter((s) => s.platform === p).length, n]).filter(([c]) => c).map(([c, n]) => `${c} ${n}`).join(' · ') : 'sem live'));
    return b;
  }));
  $('#pause').textContent = d.paused ? 'Continuar' : 'Pausar tudo';
  $('#pause').classList.toggle('on', d.paused);
  $('#auto').classList.toggle('on', d.auto[d.selected]);
}

/** Quem está ao vivo, com a Twitch e a Kick separadas. Os da lista de prioridade vêm antes, na ordem dela. */
function renderPartners() {
  const open = new Set(d.slots[d.selected].filter(Boolean).map(keyOf));
  const rank = (p) => { const n = d.queue.indexOf(keyOf(p)); return n < 0 ? Infinity : n; };
  for (const site of Object.keys(SITE)) {
    const live = (d.partners || []).filter((p) => p.platform === site && p.live).sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
    $(`.${site} small`).textContent = d.partners ? `${live.length} ao vivo` : '';
    $(`.${site} .partners`).replaceChildren(...(live.length ? live.map((p) => {
      const mine = open.has(keyOf(p));
      const row = el('div', `row${mine ? ' open' : ''}`);
      row.append(el('span', 'name', p.login), el('small', '', mine ? 'aberta' : num(p.viewers)));
      const b = btn('▶', `Abrir na ${d.names[d.selected]}`, () => act('open', { i: d.selected, platform: p.platform, login: p.login }), 'icon');
      b.disabled = d.off[d.selected] || mine;
      row.append(b, btn('↗', 'Abrir no navegador', () => act('browser', { platform: p.platform, login: p.login }), 'icon'));
      return row;
    }) : [el('p', 'empty', d.partners ? 'Ninguém ao vivo agora.' : d.message || 'Carregando…')]));
  }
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
      view.textContent = d.off[d.selected] ? 'Ligue esta conta no deck para abrir lives nela.' : `Escolha um parceiro da ${k < 2 ? 'Twitch' : 'Kick'} e clique em ▶, ou ligue “Abrir sozinho”.`;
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
      btn('✕', 'Fechar a live (e deixar de abrir sozinho nesta conta)', () => act('close', { i, k }), 'icon'),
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
  return on.length ? `Resgata com ${on.join(' e ')}.`
    : `Sem ${d.kick ? 'Twitch nem Kick' : 'Twitch'} vinculada: vincule no painel de lives do jogo. Sem isso, o deck não resgata.`;
}


function renderRules() {
  const i = d.selected;
  $('#rulesTitle').textContent = `Bônus da ${d.names[i]}`;
  $('#rules').replaceChildren(...Object.entries(KINDS).map(([kind, name]) => {
    const hours = d.rules[i][kind];
    // O bônus ativo aparece sempre, mesmo com o resgate dele desligado.
    const time = left(d.until[i][kind]) || (d.active[i].includes(kind) ? 'ativo' : '');
    const renews = hours && d.redeem;
    const row = el('div', `rule${time ? ' active' : renews ? '' : ' off'}`);
    row.append(el('b', '', `+10% ${name}`), el('small', 'time', time || (renews ? 'esperando pontos' : 'não resgata')));
    if (time) row.append(el('small', 'next', renews ? `renova sozinho por ${hours}h` : 'não renova sozinho'));
    return row;
  }));
  const a = d.accounts && d.accounts[i];
  $('#linked').textContent = !d.redeem ? 'Para resgatar sozinho, ligue em Configurar.'
    : !a ? '' : a.state !== 'ok' ? 'Entre no jogo nesta conta para receber o bônus.' : linkText(a.links);
}

function renderLog() {
  $('#log').replaceChildren(...(d.log.length ? d.log.map((x) => {
    const row = el('div', 'entry');
    row.append(el('small', '', `${new Date(x.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${x.who ? ` · ${x.who}` : ''}`), el('span', '', x.text.replace(/: resgatado$/, '')));
    return row;
  }) : [el('p', 'empty', 'Os bônus resgatados aparecem aqui.')]));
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
  renderPartners();
  renderSlots();
  renderRules();
  renderLog();
  sendRects();
}

for (const id of ['pause', 'config']) $(`#${id}`).addEventListener('click', () => act(id));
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
