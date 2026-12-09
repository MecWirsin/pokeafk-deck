// Janela de Lives: a lista dos parceiros ao vivo e o vínculo de cada conta. Só mostra; quem assiste é a pessoa.
const $ = (s) => document.querySelector(s);
const NAMES = { twitch: 'Twitch', kick: 'Kick' };
let tab = 'twitch';
let data = null;

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

const fmt = (n) => n.toLocaleString('pt-BR');

function partnerRow(p) {
  const row = el('div', `row platform-${p.platform} ${p.live ? 'live' : 'offline'}`);
  row.append(el('span', 'dot'), el('span', 'name', p.login));
  if (p.live) {
    row.append(el('span', 'viewers', `👁 ${fmt(p.viewers)}`));
    const b = el('button', 'watch', 'Assistir');
    b.title = `Assistir ${p.login} na ${NAMES[p.platform]}: no navegador ou numa janela do deck, com a conta que você escolher`;
    b.addEventListener('click', () => lives.watch(p.platform, p.login));
    row.append(b);
  } else {
    row.append(el('span', 'viewers', 'offline'));
  }
  return row;
}

function renderList() {
  const box = $('#list');
  box.replaceChildren();
  if (!data || !data.partners) {
    box.append(el('p', 'empty', data && data.message ? data.message : 'Carregando…'));
    return;
  }
  const mine = data.partners.filter((p) => p.platform === tab);
  const on = mine.filter((p) => p.live);
  const off = mine.filter((p) => !p.live);
  if (!mine.length) box.append(el('p', 'empty', `Nenhum parceiro na ${NAMES[tab]} ainda.`));
  else if (!on.length) box.append(el('p', 'empty', 'Ninguém ao vivo agora.'));
  for (const p of on) box.append(partnerRow(p));
  if (off.length) {
    box.append(el('div', 'offline-title', `Offline agora (${off.length})`));
    for (const p of off) box.append(partnerRow(p));
  }
}

function tag(platform, login) {
  const t = el('span', `tag${login ? ' yes' : ''}`, login ? `${NAMES[platform]}: ${login}` : `${NAMES[platform]}: não vinculada`);
  t.title = login ? `Twitch/Kick vinculada a esta conta no jogo` : 'Vincule no painel de lives do jogo, nesta conta';
  return t;
}

const STATE_TEXT = {
  off: 'conta desligada',
  login: 'entre no jogo nesta conta para ver',
  fora: 'abra o jogo nesta conta',
  erro: 'o jogo não respondeu; tenta de novo em 2 min',
  wait: 'carregando…',
};

function renderAccounts() {
  const box = $('#accounts');
  box.replaceChildren();
  if (!data || !data.accounts) return;
  for (const a of data.accounts) {
    const row = el('div', 'acc');
    const who = el('div', 'who');
    who.append(el('b', '', a.name));
    who.append(el('small', '', a.state === 'ok' ? (a.trainer ? `treinador ${a.trainer}` : '') : STATE_TEXT[a.state] || ''));
    row.append(who);
    if (a.state === 'ok') row.append(tag('twitch', a.links.twitch), tag('kick', a.links.kick));
    else row.append(el('span'), el('span'));
    box.append(row);
  }
}

function renderWatching() {
  const box = $('#watching');
  box.replaceChildren();
  const list = data && data.watching ? data.watching : [];
  if (!list.length) return;
  box.append(el('h2', 'first', 'Assistindo no deck'));
  for (const w of list) {
    const row = el('div', `row platform-${w.platform} ${w.live ? 'live' : 'offline'}`);
    row.append(el('span', 'dot'), el('span', 'name', `${w.login} · ${w.account}`));
    row.append(el('span', 'viewers', w.live ? NAMES[w.platform] : 'saiu do ar'));
    const show = el('button', '', 'Mostrar');
    show.addEventListener('click', () => lives.show(w.key));
    const close = el('button', '', 'Fechar');
    close.addEventListener('click', () => lives.close(w.key));
    row.append(show, close);
    box.append(row);
  }
  box.append(el('h2', '', 'Parceiros'));
}

function render() {
  for (const p of ['twitch', 'kick']) {
    const n = data && data.partners ? data.partners.filter((x) => x.platform === p && x.live).length : 0;
    $(`#count-${p}`).textContent = data && data.partners ? `· ${n} ao vivo` : '';
  }
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  $('#updated').textContent = data && data.at
    ? `Atualizado às ${new Date(data.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
    : (data && data.loading ? 'Atualizando…' : '');
  renderWatching();
  renderList();
  renderAccounts();
}

document.querySelectorAll('#tabs button').forEach((b) => {
  b.addEventListener('click', () => { tab = b.dataset.tab; render(); });
});
$('#refresh').addEventListener('click', () => lives.refresh());
lives.onData((d) => { data = d; render(); });
render();
lives.refresh();
