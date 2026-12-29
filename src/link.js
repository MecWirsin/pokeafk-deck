// O vínculo da Twitch e da Kick com o treinador, pedido pelo painel de lives do jogo. O jogo manda a pessoa à página de
// autorização do site; no navegador normal, quem está lá é outra conta. Aqui ela abre numa janela só daquela conta do
// deck, com o login que a conta já usa nas lives. Quem confere e autoriza é a pessoa: o deck só abre e fecha a janela.
const { BrowserWindow } = require('electron');

const SITES = { 'twitch.tv': 'Twitch', 'kick.com': 'Kick' };
const parse = (url) => { try { return new URL(url); } catch { return null; } };
const siteOf = (url) => {
  const u = parse(url);
  return (u && u.protocol === 'https:' && Object.keys(SITES).find((h) => u.hostname === h || u.hostname.endsWith('.' + h))) || null;
};

/** A autorização da Twitch ou da Kick que volta para o jogo. Os outros endereços desses sites não são vínculo. */
function isLinkUrl(url, origin) {
  const site = siteOf(url);
  if (!site) return false;
  const u = parse(url);
  const back = parse(u.searchParams.get('redirect_uri'));
  return /\/oauth2?\//.test(u.pathname) && !!back && back.origin === origin;
}

/** O que o jogo respondeu, no fim do endereço: "#live-linked=twitch" ou "#live-err=taken". */
function resultOf(url) {
  const m = /#live-(linked|err)=([\w-]{1,30})$/.exec(url);
  return !m ? null : m[1] === 'linked' ? { linked: m[2] } : { err: m[2] };
}

const windows = new Map(); // conta → janela

/**
 * Abre a autorização na janela da conta. onDone recebe o resultado do jogo, ou null se a janela fechou antes.
 * near: a janela do deck, para abrir no mesmo monitor.
 */
function openLink({ i, url, name, near, origin, isGoogleLogin, onGoogle, onDone }) {
  const old = windows.get(i);
  if (old && !old.isDestroyed()) old.destroy();
  const site = SITES[siteOf(url)];
  const at = near.getBounds();
  const width = 560;
  const height = Math.min(760, Math.max(480, at.height));
  const w = new BrowserWindow({
    x: Math.round(at.x + (at.width - width) / 2), y: Math.round(at.y + (at.height - height) / 2), width, height,
    title: `${name} · vincular ${site}`, autoHideMenuBar: true, backgroundColor: '#0f1115',
    webPreferences: { partition: `persist:conta${i + 1}`, contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  windows.set(i, w);
  let result = null;
  const wc = w.webContents;
  w.on('page-title-updated', (e) => e.preventDefault()); // o título diz de qual conta é a janela
  w.on('closed', () => { if (windows.get(i) === w) windows.delete(i); onDone(result, site); });

  const guard = (contents) => {
    const check = (e, to) => {
      const u = parse(to);
      if (isGoogleLogin(to)) { e.preventDefault(); onGoogle(); return; }
      if (u && u.origin === origin) {
        if (u.pathname.startsWith('/api/')) return; // o jogo recebendo a autorização
        // Já respondeu: fecha antes de abrir o jogo aqui, que seria a mesma conta entrando duas vezes.
        e.preventDefault();
        result = resultOf(to);
        setImmediate(() => { if (!w.isDestroyed()) w.close(); });
        return;
      }
      if (!siteOf(to)) e.preventDefault();
    };
    contents.on('will-navigate', check);
    contents.on('will-redirect', (e, to, _inPlace, main) => { if (main !== false) check(e, to); });
    contents.setWindowOpenHandler(({ url: to }) => {
      if (isGoogleLogin(to)) onGoogle();
      else if (siteOf(to)) contents.loadURL(to).catch(() => {});
      return { action: 'deny' };
    });
  };
  guard(wc);
  wc.loadURL(url, { httpReferrer: origin + '/' }).catch(() => {});
  return w;
}

const closeAll = () => { for (const w of [...windows.values()]) if (!w.isDestroyed()) w.destroy(); };

module.exports = { isLinkUrl, resultOf, openLink, closeAll };
