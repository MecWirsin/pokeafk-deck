// pokeAFK Deck: 4 contas do pokeAFK numa janela só.
// Cada conta roda num WebContentsView com uma partição própria (persist:contaN): login, cookies e
// localStorage separados, como 4 navegadores diferentes. A interface (barra de cima, cabeçalhos das contas e
// barra de baixo) é uma página só (ui/index.html) que fica atrás das contas e diz onde cada uma deve ficar.

const {
  app, BaseWindow, WebContentsView, Menu, ipcMain, shell, dialog, nativeTheme, session,
} = require('electron');
const path = require('path');
const config = require('./config');
const echo = require('./echo');

const GAME_URL = 'https://pokeafk.io/#jogar';
const GAME_ORIGIN = 'https://pokeafk.io';
const N = config.ACCOUNTS;
const IS_MAC = process.platform === 'darwin';

// Sites que podem abrir dentro da conta (o jogo, a checagem do Cloudflare e o login pelo Google/Discord).
// O resto (TikTok, Instagram, convite do Discord…) abre no navegador do sistema.
const INSIDE_HOSTS = [
  'pokeafk.io', 'challenges.cloudflare.com',
  'accounts.google.com', 'accounts.youtube.com', 'discord.com',
];

// O jogo vê um Chrome comum, sem "Electron" nem o nome do app no user agent
// (o login pelo Google recusa navegadores embutidos que se anunciam).
app.userAgentFallback = app.userAgentFallback
  .replace(/\sElectron\/\S+/, '')
  .replace(/\spokeafk-deck\/\S+/i, '')
  .replace(/\spokeAFK Deck\/\S+/i, '');

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let win = null;
let ui = null; // WebContentsView da interface
let cfg = null;
let cfgPath = null;
let quitting = false;

/** Estado de cada conta que não vai para o deck.json. */
const accounts = Array.from({ length: N }, () => ({
  view: null,
  startedAt: null,
  status: '',        // aviso no cabeçalho ("na tela de login", "sem conexão"…)
  loading: false,
  retryTimer: null,
  retryDelay: 0,
  flash: '',         // aviso passageiro (eco)
  flashTimer: null,
  slot: null,        // {x, y, w, h, visible} vindo da interface
}));

function isInsideHost(url) {
  try {
    const host = new URL(url).hostname;
    return INSIDE_HOSTS.some((h) => host === h || host.endsWith('.' + h));
  } catch {
    return false;
  }
}

function openExternal(url) {
  if (/^https?:\/\//i.test(url)) shell.openExternal(url);
}

// ---------------------------------------------------------------- interface

function sendState() {
  if (!ui || ui.webContents.isDestroyed()) return;
  ui.webContents.send('deck:state', {
    names: cfg.names,
    layout: cfg.layout,
    focused: cfg.focused,
    zoom: cfg.zoom,
    muted: cfg.muted,
    off: cfg.off,
    echo: cfg.echo,
    reduceMotion: cfg.reduceMotion,
    fullscreen: win ? win.isFullScreen() : false,
    version: app.getVersion(),
    platform: process.platform,
    accounts: accounts.map((a) => ({
      startedAt: a.startedAt,
      status: a.flash || a.status,
      loading: a.loading,
    })),
  });
}

function save() {
  config.save(cfgPath, cfg);
}

function layoutViews() {
  for (let i = 0; i < N; i++) {
    const a = accounts[i];
    if (!a.view) continue;
    const s = a.slot;
    if (!s || !s.visible || s.w < 10 || s.h < 10) {
      a.view.setVisible(false);
      continue;
    }
    a.view.setBounds({ x: Math.round(s.x), y: Math.round(s.y), width: Math.round(s.w), height: Math.round(s.h) });
    a.view.setVisible(true);
  }
}

function resizeUi() {
  if (!win || !ui) return;
  const [width, height] = win.getContentSize();
  ui.setBounds({ x: 0, y: 0, width, height });
}

// ---------------------------------------------------------------- contas

function effectiveZoom(i) {
  return cfg.layout === 'focus' && cfg.focused === i ? 1 : cfg.zoom;
}

function applyZoom(i) {
  const v = accounts[i].view;
  if (v && !v.webContents.isDestroyed()) v.webContents.setZoomFactor(effectiveZoom(i));
}

function applyReduceMotion(i) {
  const v = accounts[i].view;
  if (!v || v.webContents.isDestroyed()) return;
  const dbg = v.webContents.debugger;
  try {
    if (!dbg.isAttached()) dbg.attach('1.3');
    dbg.sendCommand('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: cfg.reduceMotion ? 'reduce' : '' }],
    }).catch(() => {});
  } catch {
    // DevTools aberto na conta: o "menos animações" volta quando fechar e recarregar.
  }
}

function setStatus(i, status) {
  if (accounts[i].status === status) return;
  accounts[i].status = status;
  sendState();
}

function flash(i, text) {
  const a = accounts[i];
  a.flash = text;
  clearTimeout(a.flashTimer);
  a.flashTimer = setTimeout(() => { a.flash = ''; sendState(); }, 4000);
  sendState();
}

function scheduleRetry(i) {
  const a = accounts[i];
  clearTimeout(a.retryTimer);
  // 15 s, depois 30 s, 60 s… até 5 min.
  a.retryDelay = Math.min(a.retryDelay ? a.retryDelay * 2 : 15000, 300000);
  setStatus(i, `sem conexão, tentando de novo em ${Math.round(a.retryDelay / 1000)} s`);
  a.retryTimer = setTimeout(() => {
    if (a.view) a.view.webContents.loadURL(GAME_URL).catch(() => {});
  }, a.retryDelay);
}

function startAccount(i) {
  const a = accounts[i];
  if (a.view) return;
  const view = new WebContentsView({
    webPreferences: {
      partition: `persist:conta${i + 1}`,
      preload: path.join(__dirname, 'preload-game.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // As contas escondidas (layout de foco) seguem no ritmo normal.
      backgroundThrottling: false,
    },
  });
  view.setBackgroundColor('#111117');
  view.setVisible(false);
  a.view = view;
  a.startedAt = Date.now();
  a.status = '';
  a.retryDelay = 0;
  win.contentView.addChildView(view);

  const wc = view.webContents;
  wc.setAudioMuted(!!cfg.muted[i]);

  wc.setWindowOpenHandler(({ url }) => {
    if (isInsideHost(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520, height: 720, autoHideMenuBar: true, backgroundColor: '#111117',
          title: `${cfg.names[i]} · login`,
        },
      };
    }
    openExternal(url);
    return { action: 'deny' };
  });

  wc.on('will-navigate', (e, url) => {
    if (!isInsideHost(url)) {
      e.preventDefault();
      openExternal(url);
    }
  });

  wc.on('did-start-loading', () => { a.loading = true; sendState(); });
  wc.on('did-stop-loading', () => { a.loading = false; sendState(); });
  wc.on('did-finish-load', () => {
    a.retryDelay = 0;
    if (a.status.startsWith('sem conexão')) setStatus(i, '');
    applyZoom(i);
    applyReduceMotion(i);
  });
  wc.on('did-fail-load', (_e, code, _desc, url, isMainFrame) => {
    // -3 é a navegação cancelada (outra começou), não uma falha.
    if (!isMainFrame || code === -3) return;
    if (url && !url.startsWith(GAME_ORIGIN)) return;
    scheduleRetry(i);
  });
  wc.on('render-process-gone', (_e, details) => {
    if (quitting || details.reason === 'clean-exit') return;
    setStatus(i, 'a página caiu, recarregando…');
    setTimeout(() => { if (a.view) wc.reload(); }, 3000);
  });
  wc.on('before-input-event', (e, input) => handleShortcut(e, input));

  wc.loadURL(GAME_URL).catch(() => {});
  layoutViews();
}

function stopAccount(i) {
  const a = accounts[i];
  clearTimeout(a.retryTimer);
  a.retryTimer = null;
  if (!a.view) return;
  const view = a.view;
  a.view = null;
  a.startedAt = null;
  a.status = '';
  a.loading = false;
  try { win.contentView.removeChildView(view); } catch { /* janela fechando */ }
  if (!view.webContents.isDestroyed()) view.webContents.close();
}

async function cleanReload(i) {
  const v = accounts[i].view;
  if (!v) return;
  const ses = v.webContents.session;
  await ses.clearCache();
  await ses.clearStorageData({ origin: GAME_ORIGIN, storages: ['cachestorage', 'serviceworkers'] });
  v.webContents.reloadIgnoringCache();
}

async function clearAccountData(i) {
  const { response } = await dialog.showMessageBox(win, {
    type: 'warning',
    title: 'Apagar os dados da conta',
    message: `Apagar os dados de "${cfg.names[i]}"?`,
    detail:
      'Apagar o jogo: sai do pokeAFK nesta conta e apaga tudo o que o site guarda nela (login, cache, cookies). ' +
      'Você entra de novo com o nome e a senha.\n\n' +
      'Apagar tudo: o mesmo e os cookies de todos os sites (sai também do Google e do Discord nesta conta).',
    buttons: ['Cancelar', 'Apagar o jogo', 'Apagar tudo'],
    defaultId: 0,
    cancelId: 0,
  });
  if (response === 0) return;
  const ses = session.fromPartition(`persist:conta${i + 1}`);
  await ses.clearCache();
  if (response === 1) await ses.clearStorageData({ origin: GAME_ORIGIN });
  else await ses.clearStorageData();
  if (accounts[i].view) accounts[i].view.webContents.loadURL(GAME_URL).catch(() => {});
}

// Confere de 10 em 10 s se a conta está parada na tela de login (o campo de senha à vista).
async function watchLogin() {
  for (let i = 0; i < N; i++) {
    const v = accounts[i].view;
    if (!v || v.webContents.isDestroyed() || v.webContents.isLoading()) continue;
    if (accounts[i].status.startsWith('sem conexão') || accounts[i].status.startsWith('a página caiu')) continue;
    try {
      const atLogin = await v.webContents.executeJavaScript(
        "!!document.querySelector('input[type=password]')", false);
      setStatus(i, atLogin ? 'na tela de login' : '');
    } catch { /* página trocando */ }
  }
}

// ---------------------------------------------------------------- eco

ipcMain.on('deck:echo', (event, raw) => {
  if (!cfg.echo) return;
  const from = accounts.findIndex((a) => a.view && a.view.webContents === event.sender);
  if (from < 0) return;
  const click = echo.sanitize(raw);
  if (!click) return;
  const script = echo.replayScript(click);
  accounts.forEach((a, i) => {
    if (i === from || !a.view || a.view.webContents.isDestroyed()) return;
    a.view.webContents.executeJavaScript(script, true)
      .then((ok) => { if (!ok) flash(i, 'eco: botão não está nesta tela'); })
      .catch(() => {});
  });
});

// ---------------------------------------------------------------- memória

function sendMetrics() {
  if (!ui || ui.webContents.isDestroyed()) return;
  const metrics = app.getAppMetrics();
  const byPid = new Map(metrics.map((m) => [m.pid, m]));
  const perAccount = accounts.map((a) => {
    if (!a.view || a.view.webContents.isDestroyed()) return null;
    const m = byPid.get(a.view.webContents.getOSProcessId());
    return m ? { mb: Math.round(m.memory.workingSetSize / 1024), cpu: Math.round(m.cpu.percentCPUUsage) } : null;
  });
  const totalMb = Math.round(metrics.reduce((s, m) => s + m.memory.workingSetSize, 0) / 1024);
  const totalCpu = Math.round(metrics.reduce((s, m) => s + m.cpu.percentCPUUsage, 0));
  ui.webContents.send('deck:metrics', { perAccount, totalMb, totalCpu });
}

// ---------------------------------------------------------------- ações

function setLayout(layout, focused) {
  if (!['grid', 'columns', 'focus'].includes(layout)) return;
  if (layout === 'focus' && cfg.layout !== 'focus') cfg.prevLayout = cfg.layout;
  cfg.layout = layout;
  if (Number.isInteger(focused) && focused >= 0 && focused < N) cfg.focused = focused;
  for (let i = 0; i < N; i++) applyZoom(i);
  save();
  sendState();
}

function setZoom(z) {
  cfg.zoom = config.clampZoom(z);
  for (let i = 0; i < N; i++) applyZoom(i);
  save();
  sendState();
}

function setOff(i, off) {
  cfg.off[i] = !!off;
  if (off) stopAccount(i);
  else startAccount(i);
  save();
  sendState();
}

function setMuted(i, muted) {
  cfg.muted[i] = !!muted;
  const v = accounts[i].view;
  if (v) v.webContents.setAudioMuted(cfg.muted[i]);
  save();
  sendState();
}

function accountMenu(i) {
  const a = accounts[i];
  const on = !cfg.off[i];
  return Menu.buildFromTemplate([
    { label: cfg.names[i], enabled: false },
    { type: 'separator' },
    { label: 'Renomear…', click: () => ui.webContents.send('deck:rename', i) },
    { label: 'Ampliar', enabled: on, click: () => setLayout('focus', i) },
    { type: 'separator' },
    { label: 'Recarregar', enabled: !!a.view, click: () => a.view && a.view.webContents.reload() },
    { label: 'Recarregar limpo (apaga o cache)', enabled: !!a.view, click: () => cleanReload(i) },
    { label: 'Apagar os dados da conta (entrar de novo)…', click: () => clearAccountData(i) },
    { type: 'separator' },
    { label: 'Som', type: 'checkbox', checked: !cfg.muted[i], click: (m) => setMuted(i, !m.checked) },
    { label: 'Ligada', type: 'checkbox', checked: on, click: (m) => setOff(i, !m.checked) },
    { type: 'separator' },
    {
      label: 'Ferramentas do desenvolvedor', enabled: !!a.view,
      click: () => a.view && a.view.webContents.openDevTools({ mode: 'detach' }),
    },
  ]);
}

function zoomMenu() {
  const steps = [0.5, 0.6, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5];
  return Menu.buildFromTemplate(steps.map((z) => ({
    label: `${Math.round(z * 100)}%`, type: 'radio', checked: Math.abs(cfg.zoom - z) < 0.001,
    click: () => setZoom(z),
  })));
}

function stepZoom(dir) {
  const steps = [0.5, 0.6, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5];
  let idx = steps.findIndex((z) => z >= cfg.zoom - 0.001);
  if (idx < 0) idx = steps.length - 1;
  if (dir > 0) idx = Math.min(steps.length - 1, steps[idx] > cfg.zoom + 0.001 ? idx : idx + 1);
  else idx = Math.max(0, idx - 1);
  setZoom(steps[idx]);
}

function toggleFullscreen() {
  if (!win) return;
  win.setFullScreen(!win.isFullScreen());
}

function handleShortcut(e, input) {
  if (input.type !== 'keyDown') return;
  if (input.key === 'F11' || (IS_MAC && input.meta && input.control && input.key.toLowerCase() === 'f')) {
    e.preventDefault();
    toggleFullscreen();
  }
}

ipcMain.on('deck:action', (event, msg) => {
  if (!ui || event.sender !== ui.webContents || !msg || typeof msg !== 'object') return;
  const i = Number.isInteger(msg.i) && msg.i >= 0 && msg.i < N ? msg.i : -1;
  switch (msg.type) {
    case 'ready': sendState(); sendMetrics(); break;
    case 'slots':
      if (Array.isArray(msg.slots)) {
        msg.slots.slice(0, N).forEach((s, k) => { accounts[k].slot = s && typeof s === 'object' ? s : null; });
        layoutViews();
      }
      break;
    case 'layout': setLayout(msg.layout, msg.focused); break;
    case 'toggle-focus':
      if (i < 0) break;
      if (cfg.layout === 'focus' && cfg.focused === i) setLayout(cfg.prevLayout || 'grid');
      else setLayout('focus', i);
      break;
    case 'zoom': setZoom(Number(msg.value)); break;
    case 'zoom-step': stepZoom(msg.value > 0 ? 1 : -1); break;
    case 'zoom-menu': zoomMenu().popup({ window: win }); break;
    case 'power': if (i >= 0) setOff(i, !cfg.off[i]); break;
    case 'mute': if (i >= 0) setMuted(i, !cfg.muted[i]); break;
    case 'reload': if (i >= 0 && accounts[i].view) accounts[i].view.webContents.reload(); break;
    case 'clean-reload': if (i >= 0) cleanReload(i); break;
    case 'account-menu': if (i >= 0) accountMenu(i).popup({ window: win }); break;
    case 'rename':
      if (i >= 0 && typeof msg.value === 'string') {
        const name = msg.value.trim().slice(0, 24);
        cfg.names[i] = name || `Conta ${i + 1}`;
        save();
        sendState();
      }
      break;
    case 'echo': cfg.echo = !cfg.echo; save(); sendState(); break;
    case 'reduce-motion':
      cfg.reduceMotion = !cfg.reduceMotion;
      for (let k = 0; k < N; k++) applyReduceMotion(k);
      save();
      sendState();
      break;
    case 'fullscreen': toggleFullscreen(); break;
    case 'open-data':
      shell.openPath(app.getPath('userData'));
      break;
    default: break;
  }
});

// ---------------------------------------------------------------- janela

function buildAppMenu() {
  if (!IS_MAC) {
    Menu.setApplicationMenu(null);
    return;
  }
  // No macOS o menu do app é o que faz Cmd+C/Cmd+V/Cmd+Q funcionarem.
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' },
    { role: 'editMenu' },
    {
      label: 'Visualizar',
      submenu: [
        { label: 'Tela cheia', accelerator: 'Ctrl+Cmd+F', click: toggleFullscreen },
        { label: 'Aumentar zoom', accelerator: 'Cmd+=', click: () => stepZoom(1) },
        { label: 'Diminuir zoom', accelerator: 'Cmd+-', click: () => stepZoom(-1) },
        { label: 'Zoom 100%', accelerator: 'Cmd+0', click: () => setZoom(1) },
      ],
    },
    { role: 'windowMenu' },
  ]));
}

function createWindow() {
  nativeTheme.themeSource = 'dark';
  cfgPath = path.join(app.getPath('userData'), 'deck.json');
  cfg = config.load(cfgPath);

  const b = cfg.windowBounds;
  win = new BaseWindow({
    width: b ? b.width : 1400,
    height: b ? b.height : 900,
    x: b ? b.x : undefined,
    y: b ? b.y : undefined,
    minWidth: 800,
    minHeight: 500,
    title: 'pokeAFK Deck',
    backgroundColor: '#111117',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'ui', 'icon.png'),
  });
  if (cfg.maximized) win.maximize();

  ui = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload-ui.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // A interface fica quase toda atrás das contas: sem isto o Chromium a trata como escondida e para os timers.
      backgroundThrottling: false,
    },
  });
  ui.setBackgroundColor('#111117');
  win.contentView.addChildView(ui);
  resizeUi();
  ui.webContents.loadFile(path.join(__dirname, 'ui', 'index.html'));
  ui.webContents.on('before-input-event', (e, input) => handleShortcut(e, input));
  ui.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  ui.webContents.on('will-navigate', (e) => e.preventDefault());

  for (let i = 0; i < N; i++) if (!cfg.off[i]) startAccount(i);

  win.on('resize', resizeUi);
  win.on('enter-full-screen', () => { resizeUi(); sendState(); });
  win.on('leave-full-screen', () => { resizeUi(); sendState(); });
  win.on('close', () => {
    quitting = true;
    cfg.maximized = win.isMaximized();
    if (!win.isMaximized() && !win.isFullScreen() && !win.isMinimized()) cfg.windowBounds = win.getBounds();
    save();
  });
  win.on('closed', () => { win = null; ui = null; });

  setInterval(sendMetrics, 3000);
  setInterval(watchLogin, 10000);
  // O tempo rodando no cabeçalho de cada conta.
  setInterval(sendState, 30000);
}

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(() => {
  buildAppMenu();
  createWindow();
});

app.on('window-all-closed', () => app.quit());
