// O tutorial do deck: uma camada transparente por cima da janela, com um balão que aponta para cada botão. Ela só existe
// enquanto o tutorial está aberto; ao terminar, a página fecha e não gasta mais nada. Os textos ficam em tour/tour.js.
const path = require('path');
const { WebContentsView, ipcMain } = require('electron');

/**
 * page(kind): a página onde estão os botões ({ wc, x, y }, com o canto dela na janela) de cada tutorial: 'deck' ou 'lives'.
 * done(kind): a pessoa terminou ou pulou.
 */
function createTour({ getWindow, page, done, onInput }) {
  let view = null;
  let kind = '';

  const fromTour = (e) => !!view && e.sender === view.webContents;

  function fit() {
    const win = getWindow();
    if (!view || !win) return;
    const [width, height] = win.getContentSize();
    view.setBounds({ x: 0, y: 0, width, height });
  }

  /** As contas e as lives voltam para a frente quando o deck se arruma: o tutorial fica sempre por cima. */
  function raise() {
    const win = getWindow();
    if (view && win && win.contentView.children.at(-1) !== view) win.contentView.addChildView(view);
  }

  function start(which) {
    const win = getWindow();
    if (view || !win) return;
    kind = which;
    view = new WebContentsView({
      webPreferences: { preload: path.join(__dirname, 'preload-tour.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    view.setBackgroundColor('#00000000');
    const wc = view.webContents;
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (e) => e.preventDefault());
    wc.on('before-input-event', onInput);
    wc.on('did-finish-load', () => { raise(); wc.focus(); });
    wc.on('render-process-gone', close);
    fit();
    wc.loadFile(path.join(__dirname, 'tour', 'index.html'), { hash: which });
    raise();
  }

  function close() {
    if (!view) return;
    const win = getWindow();
    const old = view;
    view = null;
    if (win && !win.isDestroyed()) win.contentView.removeChildView(old);
    if (!old.webContents.isDestroyed()) old.webContents.close();
  }

  /** O retângulo, na janela, que junta os elementos à vista da primeira opção que tiver algum. */
  ipcMain.handle('tour:rect', async (e, options) => {
    if (!fromTour(e) || !Array.isArray(options)) return null;
    const p = page(kind);
    if (!p || p.wc.isDestroyed()) return null;
    const r = await p.wc.executeJavaScript(`(() => {
      for (const css of ${JSON.stringify(options.map(String))}) {
        const rs = [...document.querySelectorAll(css)].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
        if (!rs.length) continue;
        const x = Math.max(0, Math.min(...rs.map((r) => r.left)));
        const y = Math.max(0, Math.min(...rs.map((r) => r.top)));
        return { x, y, w: Math.min(innerWidth, Math.max(...rs.map((r) => r.right))) - x, h: Math.min(innerHeight, Math.max(...rs.map((r) => r.bottom))) - y };
      }
      return null;
    })()`).catch(() => null);
    return r && { ...r, x: r.x + p.x, y: r.y + p.y };
  });

  ipcMain.on('tour:end', (e) => {
    if (!fromTour(e)) return;
    const which = kind;
    close();
    done(which);
  });

  return { start, close, raise, fit, active: () => !!view };
}

module.exports = { createTour };
