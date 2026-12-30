// A janela "Configurar lives". Mexe num rascunho: nada muda no deck até clicar em Salvar.
const $ = (s) => document.querySelector(s);
const SITE = { twitch: 'Twitch', kick: 'Kick' };
const KINDS = ['xp', 'loot', 'capture'];
const FLAGS = ['chest', 'redeem', 'kick', 'elsewhere', 'eco', 'noAds'];
let draft = null; // { lists: {twitch: [], kick: []}, open, auto, rules, flags… }
let d = null;     // o que o deck manda: quem está ao vivo, os nomes das contas, os preços
let drag = null;

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const btn = (text, title, fn) => { const b = el('button', '', text); b.title = title; b.addEventListener('click', fn); return b; };
const num = (n) => n.toLocaleString('pt-BR');
const partners = (site) => (d.partners || []).filter((p) => p.platform === site);
const find = (site, id) => partners(site).find((p) => p.login.toLowerCase() === id);

function move(site, from, to) {
  const list = draft.lists[site];
  const at = Math.max(0, Math.min(list.length - 1, to));
  list.splice(at, 0, list.splice(from, 1)[0]);
  renderSite(site);
  return at;
}

function item(site, id, n) {
  const p = find(site, id);
  const row = el('div', `item${p && p.live ? '' : ' off'}`);
  row.draggable = true;
  row.tabIndex = 0;
  row.title = 'Arraste para mudar a ordem (ou Alt + ↑ e ↓)';
  row.append(el('span', 'grip', '⠿'), el('span', 'pos', n + 1), el('span', 'name', p ? p.login : id));
  if (p && p.live) row.append(el('span', 'on-air', `● ${num(p.viewers)}`));
  row.append(btn('⤒', 'Pôr em primeiro', () => move(site, n, 0)), btn('✕', 'Tirar da lista', () => { draft.lists[site].splice(n, 1); renderSite(site); }));
  row.addEventListener('keydown', (e) => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const at = move(site, n, n + (e.key === 'ArrowUp' ? -1 : 1));
    document.querySelectorAll(`.${site} .item`)[at].focus();
  });
  row.addEventListener('dragstart', (e) => { drag = { site, n }; row.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; });
  row.addEventListener('dragend', () => { drag = null; row.classList.remove('drag'); clearMarks(); });
  const below = (e) => { const r = row.getBoundingClientRect(); return e.clientY > r.y + r.height / 2; };
  row.addEventListener('dragover', (e) => {
    if (!drag || drag.site !== site) return; // um canal da Twitch não vai para a lista da Kick
    e.preventDefault();
    clearMarks();
    row.classList.add(below(e) ? 'after' : 'before');
  });
  row.addEventListener('drop', (e) => {
    if (!drag || drag.site !== site) return;
    e.preventDefault();
    const to = n + (below(e) ? 1 : 0);
    const from = drag.n;
    drag = null;
    move(site, from, to > from ? to - 1 : to);
  });
  return row;
}
const clearMarks = () => document.querySelectorAll('.before, .after').forEach((e) => e.classList.remove('before', 'after'));

function renderSite(site) {
  if (drag) return; // não refaz a lista no meio do arrasto
  const box = $(`.site.${site}`);
  const old = box.querySelector('.list');
  const top = old ? old.scrollTop : 0;
  const list = draft.lists[site];
  const head = el('div', 'head');
  const live = list.filter((id) => (find(site, id) || {}).live).length;
  head.append(el('span', 'tag', SITE[site]), el('h2', '', 'Ordem de prioridade'), el('small', '', `${list.length} na lista · ${live} ao vivo`));
  const rows = el('div', 'list');
  rows.append(...(list.length ? list.map((id, n) => item(site, id, n)) : [el('p', 'empty', 'Lista vazia. Adicione um parceiro abaixo.')]));
  const out = el('div', 'out');
  const left = partners(site).filter((p) => !list.includes(p.login.toLowerCase()));
  if (left.length) {
    const title = el('div');
    title.append(el('small', '', 'Fora da lista: clique para adicionar'), btn('Adicionar todos', 'Põe todos no fim da lista', () => { list.push(...left.map((p) => p.login.toLowerCase())); renderSite(site); }));
    const chips = el('div', 'chips');
    chips.append(...left.map((p) => btn(`+ ${p.login}${p.live ? ' ●' : ''}`, p.live ? 'Ao vivo agora' : 'Fora do ar', () => { list.push(p.login.toLowerCase()); renderSite(site); })));
    out.append(title, chips);
  } else out.append(el('small', '', d.partners ? 'Todos os parceiros já estão na lista.' : 'Entre no jogo para ver os parceiros.'));
  const count = el('label', 'count');
  const sel = el('select');
  sel.append(...[0, 1, 2].map((n) => new Option(n, n)));
  sel.value = draft.open[site];
  sel.addEventListener('change', () => { draft.open[site] = Number(sel.value); });
  count.append(el('span', '', 'Lives abertas por conta'), sel);
  box.replaceChildren(head, rows, out, count);
  rows.scrollTop = top;
}

function renderAccounts() {
  $('#accounts').replaceChildren(...d.names.map((name, i) => {
    const tr = el('tr');
    const cell = (c) => { const td = el('td'); td.append(c); tr.append(td); };
    cell(el('span', '', d.off[i] ? `${name} (desligada)` : name));
    const auto = el('input');
    auto.type = 'checkbox';
    auto.checked = draft.auto[i];
    auto.setAttribute('aria-label', `Abrir as lives da lista na ${name}`);
    auto.addEventListener('change', () => { draft.auto[i] = auto.checked; });
    cell(auto);
    for (const kind of KINDS) {
      const sel = el('select');
      sel.append(new Option('Não resgatar', 0), ...[1, 3, 5, 10].map((h) => new Option(`${h}h · ${num(d.cost.twitch[kind][h])} / ${num(d.cost.kick[kind][h])}`, h)));
      sel.value = draft.rules[i][kind];
      sel.addEventListener('change', () => { draft.rules[i][kind] = Number(sel.value); });
      cell(sel);
    }
    return tr;
  }));
}

function renderFlags() {
  for (const id of FLAGS) $(`#${id}`).checked = draft[id];
  for (const id of ['kick', 'elsewhere']) $(`#${id}`).disabled = !draft.redeem;
}
for (const id of FLAGS) $(`#${id}`).addEventListener('change', (e) => { draft[id] = e.target.checked; renderFlags(); });

$('#cancel').addEventListener('click', () => lives.send('config-close'));
$('#save').addEventListener('click', () => {
  const { lists, ...rest } = draft;
  lives.send('config-save', { c: { ...rest, queue: Object.keys(SITE).flatMap((site) => lists[site].map((id) => `${site}:${id}`)) } });
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') lives.send('config-close'); });

lives.onData((x) => {
  if (!x || !x.names) return;
  const before = d && JSON.stringify(d.partners);
  d = x;
  if (!draft) {
    draft = JSON.parse(JSON.stringify({
      open: d.open, auto: d.auto, rules: d.rules, ...Object.fromEntries(FLAGS.map((k) => [k, d[k]])),
      lists: Object.fromEntries(Object.keys(SITE).map((s) => [s, d.queue.filter((k) => k.startsWith(`${s}:`)).map((k) => k.slice(s.length + 1))])),
    }));
    renderAccounts();
    renderFlags();
  } else if (before === JSON.stringify(d.partners)) return;
  for (const site of Object.keys(SITE)) renderSite(site);
});
lives.refresh();
