// Eco: um clique numa conta se repete nas outras. O que se repete é o botão, não a posição na tela: a página
// clicada conta qual elemento foi (o caminho dele e o texto), e nas outras o deck clica o elemento no mesmo
// caminho com o mesmo texto, ou o único com esse texto. Digitação nunca se repete (o chat receberia a mesma
// mensagem 4 vezes).

const TEXT_OF =
  "const textOf = el => String(el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText || el.value || '')" +
  ".trim().replace(/\\s+/g, ' ').slice(0, 80);";

/** Relê os campos um a um: a página não escolhe o script que roda nas outras contas. */
function sanitize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const num = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5);
  const tag = str(raw.tag, 20);
  if (!/^[a-z][a-z0-9-]*$/.test(tag)) return null;
  return { path: str(raw.path, 2000), tag, text: str(raw.text, 80), fx: num(raw.fx), fy: num(raw.fy) };
}

/** Script que repete o clique noutra conta; devolve true se achou o mesmo botão e clicou. */
function replayScript(click) {
  return `((m) => {${TEXT_OF}
    let el = null;
    try { el = document.querySelector(m.path); } catch (e) { }
    if (el && textOf(el) !== m.text) el = null;
    if (!el && m.text) {
      let same = [];
      try { same = [...document.querySelectorAll(m.tag)].filter(c => textOf(c) === m.text); } catch (e) { }
      if (same.length === 1) el = same[0];
    }
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const base = { bubbles: true, cancelable: true, composed: true, view: window, button: 0,
                   clientX: r.left + r.width * m.fx, clientY: r.top + r.height * m.fy };
    const pointer = { ...base, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    el.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, buttons: 1 }));
    el.dispatchEvent(new MouseEvent('mousedown', { ...base, buttons: 1 }));
    el.dispatchEvent(new PointerEvent('pointerup', pointer));
    el.dispatchEvent(new MouseEvent('mouseup', base));
    el.click();
    return true;
  })(${JSON.stringify(click)})`;
}

module.exports = { sanitize, replayScript, TEXT_OF };
