// Roda na página do jogo de cada conta, num mundo isolado (a página não vê nada daqui).
// Só serve ao eco: cada clique de verdade vira uma mensagem para o deck. Os cliques que o próprio deck repete
// não são "de verdade" (isTrusted falso), então não voltam em eco.
const { ipcRenderer } = require('electron');

const textOf = (el) => String(el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText || el.value || '')
  .trim().replace(/\s+/g, ' ').slice(0, 80);

const clickable = 'button, a, input, select, textarea, label, summary, [role=button], [role=tab], [role=menuitem], [role=option], [onclick], [tabindex]';

const pathOf = (el) => {
  const parts = [];
  for (; el && el !== document.body && el.parentElement; el = el.parentElement) {
    const same = [...el.parentElement.children].filter((c) => c.tagName === el.tagName);
    parts.unshift(el.tagName.toLowerCase() + (same.length > 1 ? `:nth-of-type(${same.indexOf(el) + 1})` : ''));
  }
  return parts.length ? 'body > ' + parts.join(' > ') : 'body';
};

// Só no jogo. Nunca no login do Google/Discord nem em outro site: lá o eco repetiria os cliques de um login nos
// logins das outras contas, ao mesmo tempo, que é o jeito de um robô.
if (window.top === window && location.origin === 'https://pokeafk.io') {
  window.addEventListener('click', (e) => {
    if (!e.isTrusted || !(e.target instanceof Element)) return;
    const el = e.target.closest(clickable) || e.target;
    // Campos de texto não se repetem: clicar num campo é para digitar, e digitação não tem eco.
    if (el.matches('input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]), textarea')) return;
    const r = el.getBoundingClientRect();
    ipcRenderer.send('deck:echo', {
      path: pathOf(el),
      tag: el.tagName.toLowerCase(),
      text: textOf(el),
      fx: r.width ? (e.clientX - r.left) / r.width : 0.5,
      fy: r.height ? (e.clientY - r.top) / r.height : 0.5,
    });
  }, true);
}
