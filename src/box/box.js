// A caixa de aviso: mostra o que o processo principal mandou e devolve o botão escolhido. Tudo entra como texto.
const $ = (id) => document.getElementById(id);
const add = (to, tag, text, cls) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  to.append(el);
  return el;
};

/** Linhas soltas viram parágrafos; as que começam com "- ", "• " ou dois espaços viram uma lista. */
function fill(to, text) {
  let list = null;
  for (const raw of String(text || '').split('\n')) {
    const item = /^(?:\s*[-•]\s+|\s{2,})(.+)$/.exec(raw);
    if (item) { list = list || add(to, 'ul'); add(list, 'li', item[1]); continue; }
    list = null;
    const line = raw.trim();
    if (line) add(to, 'p', line, line.endsWith(':') ? 'head' : '');
  }
}

window.box.get().then((d) => {
  if (!d) return;
  document.body.classList.add(d.type === 'warning' ? 'warning' : 'info');
  document.title = d.title || 'pokeAFK Deck';
  $('icon').textContent = d.icon || { warning: '⚠️', question: '❔' }[d.type] || '💬';
  $('title').textContent = d.title || 'pokeAFK Deck';
  $('message').textContent = d.message || '';
  fill($('detail'), d.detail);
  // O botão principal fica sempre por último, à direita.
  const order = d.buttons.map((_, n) => n).filter((n) => n !== d.defaultId).concat(d.defaultId);
  for (const n of order) {
    const b = add($('buttons'), 'button', d.buttons[n], (d.danger || []).includes(n) ? 'danger' : n === d.defaultId ? 'main' : '');
    b.onclick = () => window.box.answer(n);
    if (n === d.defaultId) b.focus();
  }
  const cancel = () => window.box.answer(d.cancelId);
  $('close').onclick = cancel;
  addEventListener('keydown', (e) => { if (e.key === 'Escape') cancel(); });
  const main = document.querySelector('main');
  window.box.ready(document.querySelector('header').offsetHeight + main.scrollHeight + $('buttons').offsetHeight);
});
