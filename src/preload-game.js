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

// ---------------------------------------------------------------- userscripts
// Os scripts .user.js instalados no deck (botão 🧩 Scripts) rodam aqui, no mesmo mundo isolado: veem a página (o
// DOM), mas a página não vê nada deles. As funções GM_* do Tampermonkey que eles usam são feitas pelo deck: o
// armazenamento é um só para as 4 contas (como o do Tampermonkey é um só para todas as abas).
(() => {
  if (window.top !== window) return; // @noframes: só a página, nunca os iframes
  let scripts = [];
  try { scripts = ipcRenderer.sendSync('us:load', location.href) || []; } catch { return; }
  if (!Array.isArray(scripts) || !scripts.length) return;

  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const byId = new Map(); // id do script → { values, listeners }
  const menu = new Map(); // "id:n" → { name, fn, scriptName }
  let menuSeq = 0;
  let listenerSeq = 0;
  const menuChanged = () => {
    ipcRenderer.send('us:menu', [...menu.entries()].map(([key, m]) => ({ key, name: m.name, script: m.scriptName })));
  };

  ipcRenderer.on('us:changed', (_e, msg) => {
    const st = msg && byId.get(msg.id);
    if (!st) return;
    if (msg.value === undefined) delete st.values[msg.key];
    else st.values[msg.key] = msg.value;
    for (const l of st.listeners.values()) {
      if (l.key !== msg.key) continue;
      try { l.fn(msg.key, clone(msg.old), clone(msg.value), true); } catch (err) { console.error(err); }
    }
  });
  ipcRenderer.on('us:menu-run', (_e, key) => {
    const m = menu.get(key);
    if (!m) return;
    try { m.fn(); } catch (err) { console.error(`[${m.scriptName}]`, err); }
  });

  function api(s) {
    const st = { values: s.values || {}, listeners: new Map() };
    byId.set(s.id, st);
    const has = (key) => Object.prototype.hasOwnProperty.call(st.values, key);
    const set = (key, value) => {
      key = String(key);
      const old = st.values[key];
      value = clone(value);
      if (value === undefined) delete st.values[key];
      else st.values[key] = value;
      ipcRenderer.send('us:set', { id: s.id, key, value });
      for (const l of st.listeners.values()) {
        if (l.key !== key) continue;
        try { l.fn(key, clone(old), clone(value), false); } catch (err) { console.error(err); }
      }
    };
    const xhr = (d = {}) => {
      const reqId = `${s.id}:${Date.now()}:${Math.random()}`;
      const call = (name, res) => {
        if (typeof d[name] !== 'function') return;
        try { d[name](res); } catch (err) { console.error(err); }
      };
      let aborted = false;
      ipcRenderer.invoke('us:xhr', {
        id: s.id, reqId, method: d.method, url: String(d.url || ''), headers: d.headers, timeout: d.timeout,
        data: typeof d.data === 'string' || d.data === undefined ? d.data : JSON.stringify(d.data),
      }).then((r) => {
        if (aborted) return;
        if (!r || r.kind === 'error') { call('onerror', { status: 0, statusText: r ? r.error : '', readyState: 4, finalUrl: d.url }); return; }
        if (r.kind === 'timeout') { call('ontimeout', { status: 0, readyState: 4, finalUrl: d.url }); return; }
        let response = r.text;
        if (d.responseType === 'json') { try { response = JSON.parse(r.text); } catch { response = null; } }
        const res = {
          status: r.status, statusText: r.statusText, readyState: 4, responseHeaders: r.headers,
          responseText: r.text, response, finalUrl: r.finalUrl, context: d.context,
        };
        call('onreadystatechange', res);
        call('onload', res);
        call('onloadend', res);
      }, () => call('onerror', { status: 0, readyState: 4, finalUrl: d.url }));
      return { abort: () => { aborted = true; ipcRenderer.send('us:xhr-abort', reqId); call('onabort', {}); } };
    };
    const info = {
      script: { ...s.info },
      scriptMetaStr: s.metaStr,
      scriptHandler: 'pokeAFK Deck',
      version: s.deckVersion,
      scriptWillUpdate: false,
    };
    const fns = {
      GM_info: info,
      GM_getValue: (key, def) => (has(String(key)) ? clone(st.values[String(key)]) : def),
      GM_setValue: set,
      GM_deleteValue: (key) => set(key, undefined),
      GM_listValues: () => Object.keys(st.values),
      GM_addValueChangeListener: (key, fn) => {
        const n = ++listenerSeq;
        st.listeners.set(n, { key: String(key), fn });
        return n;
      },
      GM_removeValueChangeListener: (n) => { st.listeners.delete(n); },
      GM_registerMenuCommand: (name, fn) => {
        const n = ++menuSeq;
        menu.set(`${s.id}:${n}`, { name: String(name).slice(0, 80), fn, scriptName: s.info.name });
        menuChanged();
        return n;
      },
      GM_unregisterMenuCommand: (n) => { if (menu.delete(`${s.id}:${n}`)) menuChanged(); },
      GM_xmlhttpRequest: xhr,
      GM_openInTab: (url) => {
        ipcRenderer.send('us:open', { id: s.id, url: String(url) });
        return { close() {}, closed: false, onclose: null };
      },
      GM_addStyle: (css) => {
        const el = document.createElement('style');
        el.textContent = String(css);
        (document.head || document.documentElement).appendChild(el);
        return el;
      },
      GM_setClipboard: (text) => ipcRenderer.send('us:clipboard', String(text)),
      unsafeWindow: window,
    };
    // A API nova (GM.getValue…), com promessas.
    fns.GM = {
      info,
      getValue: async (k, d) => fns.GM_getValue(k, d),
      setValue: async (k, v) => fns.GM_setValue(k, v),
      deleteValue: async (k) => fns.GM_deleteValue(k),
      listValues: async () => fns.GM_listValues(),
      xmlHttpRequest: fns.GM_xmlhttpRequest,
      openInTab: fns.GM_openInTab,
      registerMenuCommand: fns.GM_registerMenuCommand,
      setClipboard: async (t) => fns.GM_setClipboard(t),
      addStyle: fns.GM_addStyle,
    };
    return fns;
  }

  function run(s) {
    try {
      const fns = api(s);
      const names = Object.keys(fns);
      const body = new Function(...names, `${s.code}\n//# sourceURL=userscript-${s.id}.user.js`);
      body.apply(window, names.map((k) => fns[k]));
    } catch (err) {
      console.error(`[pokeAFK Deck] o script "${s.info.name}" deu erro:`, err);
      ipcRenderer.send('us:error', { id: s.id, message: String((err && err.message) || err) });
    }
  }

  const when = { 'document-start': [], 'document-end': [], 'document-idle': [] };
  for (const s of scripts) (when[s.runAt] || when['document-idle']).push(s);
  when['document-start'].forEach(run);
  const onReady = () => {
    when['document-end'].forEach(run);
    setTimeout(() => when['document-idle'].forEach(run), 0);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady, { once: true });
  else onReady();
})();
