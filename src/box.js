// As caixas de aviso e de pergunta do deck, no visual dele. Uso igual ao dialog.showMessageBox do Electron:
// showBox(janela, { type, title, message, detail, buttons, defaultId, cancelId }) devolve { response }.
// Extras: icon (um emoji) e danger (os botões que apagam algo). A janela só existe enquanto a caixa está aberta.
const path = require('path');
const { BrowserWindow, dialog, ipcMain, screen } = require('electron');

const WIDTH = 440;
const WIN = process.platform === 'win32';
const open = new Map(); // webContents.id -> { opts, ready, answer }

const alive = (w) => !!w && !w.isDestroyed();

function create(parent, opts) {
  return new Promise((resolve) => {
    const cancel = opts.cancelId ?? 0;
    const active = alive(parent) && parent.isFocused();
    const box = new BrowserWindow({
      parent: alive(parent) ? parent : undefined, modal: alive(parent) && !WIN, title: opts.title || 'pokeAFK Deck',
      width: WIDTH, height: 200, useContentSize: true, show: false, frame: false,
      resizable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: alive(parent),
      backgroundColor: '#1e222b', icon: path.join(__dirname, 'ui', 'icon.png'),
      webPreferences: { preload: path.join(__dirname, 'preload-box.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    const wc = box.webContents;
    const id = wc.id;
    let response = cancel;
    let broken = false;
    const fail = () => { broken = true; if (alive(box)) box.destroy(); };
    // Se a página da caixa não abrir, a pergunta aparece na caixa do sistema: nunca some.
    const timer = setTimeout(fail, 8000);

    open.set(id, {
      opts,
      ready(height) {
        clearTimeout(timer);
        if (!alive(box) || box.isVisible()) return;
        const near = alive(parent) ? parent.getNormalBounds() : screen.getPrimaryDisplay().workArea;
        const b = alive(parent) && (parent.isMaximized() || parent.isFullScreen()) ? parent.getBounds() : near;
        const a = screen.getDisplayMatching(b).workArea;
        const h = Math.max(120, Math.min(Math.ceil(height), a.height - 40));
        const inside = (v, from, size, room) => Math.round(Math.max(from, Math.min(v, from + room - size)));
        box.setBounds({
          x: inside(b.x + (b.width - WIDTH) / 2, a.x, WIDTH, a.width), y: inside(b.y + (b.height - h) / 2, a.y, h, a.height), width: WIDTH, height: h,
        });
        // Um aviso que chega sozinho não tira a pessoa do jogo ou do programa que ela está usando.
        if (!WIN || !alive(parent) || active || BrowserWindow.getFocusedWindow()) box.show(); else box.showInactive();
        // No Windows, uma janela "modal" não aparece com showInactive: a de trás é travada na mão.
        if (WIN && alive(parent)) parent.setEnabled(false);
      },
      answer(n) {
        if (Number.isInteger(n) && n >= 0 && n < opts.buttons.length) response = n;
        if (alive(box)) box.close();
      },
    });
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (e) => e.preventDefault());
    wc.on('render-process-gone', fail);
    let focused = false;
    box.on('focus', () => { focused = true; });
    box.on('blur', () => { focused = false; });
    const release = () => { if (WIN && alive(parent)) parent.setEnabled(true); };
    box.on('close', () => { release(); if (focused && alive(parent)) parent.focus(); });
    box.on('closed', () => {
      clearTimeout(timer);
      release();
      open.delete(id);
      if (!broken) { resolve({ response }); return; }
      const { icon, danger, ...plain } = opts;
      resolve(alive(parent) ? dialog.showMessageBox(parent, plain) : dialog.showMessageBox(plain));
    });
    box.loadFile(path.join(__dirname, 'box', 'index.html')).catch(fail);
  });
}

// Uma caixa por vez: a próxima espera a anterior ser respondida.
let last = Promise.resolve();
function showBox(parent, opts) {
  const o = { buttons: ['OK'], ...opts };
  const next = last.then(() => create(parent, o));
  last = next.catch(() => {});
  return next;
}

ipcMain.handle('box:get', (e) => {
  const b = open.get(e.sender.id);
  if (!b) return null;
  const { type, title, message, detail, buttons, defaultId, cancelId, icon, danger } = b.opts;
  return { type, title, message, detail, buttons, defaultId: defaultId ?? 0, cancelId: cancelId ?? 0, icon, danger };
});
ipcMain.on('box:ready', (e, height) => { const b = open.get(e.sender.id); if (b && Number.isFinite(height)) b.ready(height); });
ipcMain.on('box:answer', (e, n) => { const b = open.get(e.sender.id); if (b) b.answer(n); });

module.exports = { showBox };
