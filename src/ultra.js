// O Modo ULTRA Economia do próprio jogo. O deck faz o caminho que a pessoa faria, com cliques de verdade (o jogo
// ignora os cliques de script): ⚙ Configurações → Desempenho → Ultra economia. Desligar é o "voltar" da tela ULTRA.
// São 3 cliques por conta, cada um assim que o botão aparece e para de se mexer, sem espera fixa.
const ULTRA = {
  screen: '[data-sv="back"]',               // a tela ULTRA (ou a de bateria) está à vista
  ultraMode: '.hs-saver[data-mode="ultra"]', // só a tela ULTRA (a de bateria fica como a pessoa pôs)
  gear: 'button[data-act="settings"]',
  tab: '#hs-tab-performance',
  option: '[data-hs-perf="ultra"]',
  back: '[data-sv="back"]',
};

/** Se o elemento (o primeiro à vista) existe na página da conta. */
const hasVisible = (wc, selector) => wc.executeJavaScript(`[...document.querySelectorAll(${JSON.stringify(selector)})]
  .some((e) => e.getBoundingClientRect().width > 0)`, false);

/** Espera o elemento aparecer e parar no lugar; devolve o meio dele, ou null se o tempo acabar. */
const settled = (wc, selector, ms) => wc.executeJavaScript(`(async () => {
  let last = '';
  for (const end = performance.now() + ${ms}; performance.now() < end; await new Promise((r) => setTimeout(r, 40))) {
    const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.getBoundingClientRect().width > 0);
    if (!el) { last = ''; continue; }
    if (!last) el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = el.getBoundingClientRect();
    const now = [r.left, r.top, r.width, r.height].map(Math.round).join();
    if (now === last) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    last = now;
  }
  return null;
})()`, false);

/** Espera o elemento sumir. */
const gone = (wc, selector, ms) => wc.executeJavaScript(`(async () => {
  const there = () => [...document.querySelectorAll(${JSON.stringify(selector)})].some((e) => e.getBoundingClientRect().width > 0);
  for (const end = performance.now() + ${ms}; performance.now() < end; await new Promise((r) => setTimeout(r, 40))) if (!there()) return true;
  return !there();
})()`, false);

/** Como a conta está: 'fora' (não entrou no jogo), 'pronta' (já no modo pedido) ou 'mudar'. */
async function check(wc, want) {
  if (!(await hasVisible(wc, ULTRA.gear)) && !(await hasVisible(wc, ULTRA.screen))) return 'fora';
  return (await hasVisible(wc, want ? ULTRA.screen : ULTRA.ultraMode)) === want ? 'pronta' : 'mudar';
}

/** Põe ou tira o ULTRA numa conta que está à vista. true se deu certo. */
async function apply(wc, want, clickAt) {
  const click = async (selector, ms) => {
    const pos = await settled(wc, selector, ms);
    if (pos) await clickAt(wc, pos);
    return !!pos;
  };
  if (!want) return await click(ULTRA.back, 2000) && gone(wc, ULTRA.ultraMode, 3000);
  if (!(await hasVisible(wc, ULTRA.tab)) && !(await click(ULTRA.gear, 2000))) return false;
  if (!(await hasVisible(wc, ULTRA.option)) && !(await click(ULTRA.tab, 3000))) return false;
  return await click(ULTRA.option, 3000) && !!(await settled(wc, ULTRA.screen, 5000));
}

module.exports = { check, apply };
