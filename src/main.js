// pokeAFK Deck: 4 contas do pokeAFK numa janela só.
// Cada conta roda num WebContentsView com uma partição própria (persist:contaN): login, cookies e
// localStorage separados, como 4 navegadores diferentes. A interface (barra de cima, cabeçalhos das contas e
// barra de baixo) é uma página só (ui/index.html) que fica atrás das contas e diz onde cada uma deve ficar.

const {
  app, BaseWindow, BrowserWindow, WebContentsView, Menu, ipcMain, shell, dialog, nativeTheme, session,
  clipboard, net,
} = require('electron');
const path = require('path');
const config = require('./config');
const echo = require('./echo');
const link = require('./link');
const { showBox } = require('./box');
const lives = require('./lives');
const { createLiveCenter } = require('./livecenter');
const permissions = require('./permissions');
const { createTour } = require('./tour');
const ultra = require('./ultra');
const userscripts = require('./userscripts');
const vote = require('./vote');
const { Updater } = require('./updater');
const { fixShortcut } = require('./shortcut');
const analyzer = require('./analyzer');
const { tiersFrom } = require('./tiers');

const GAME_URL = 'https://pokeafk.io/#jogar';
const GAME_ORIGIN = 'https://pokeafk.io';
const N = config.ACCOUNTS;

// CSS que o deck põe no jogo. O painel da direita do mapa (busca e filtros das hunts) tem a rolagem desligada pelo
// jogo: numa janela baixa, os filtros empurram a lista de hunts para fora e não dá para chegar nela.
const GAME_CSS = '.mx-side { overflow-y: auto !important; overscroll-behavior: contain; }';

const IS_MAC = process.platform === 'darwin';

// Sites que podem abrir dentro da conta (o jogo, a checagem do Cloudflare e o login pelo Discord).
// O resto (TikTok, Instagram, convite do Discord…) abre no navegador do sistema.
const INSIDE_HOSTS = [
  'pokeafk.io', 'challenges.cloudflare.com', 'discord.com',
];

// O login com Google não abre no deck. O Google não aceita login de conta Google dentro de app com navegador
// embutido, e várias contas Google entrando ao mesmo tempo pelo mesmo app parecem robô: o Google pode desativar as
// contas. No deck, entra-se no jogo com e-mail e senha.
function isGoogleLogin(url) {
  try {
    const u = new URL(url);
    if (u.origin === GAME_ORIGIN) return u.pathname.startsWith('/api/auth/google/');
    return /(^|\.)google\.[a-z.]+$/i.test(u.hostname) || u.hostname === 'accounts.youtube.com';
  } catch {
    return false;
  }
}

// O jogo vê um user agent sem "Electron" nem o nome do app.
app.userAgentFallback = app.userAgentFallback
  .replace(/\sElectron\/\S+/, '')
  .replace(/\spokeafk-deck\/\S+/i, '')
  .replace(/\spokeAFK Deck\/\S+/i, '');

// As lives do mesmo site numa conta dividem um processo (contas diferentes nunca dividem): gasta menos memória.
app.commandLine.appendSwitch('process-per-site');

permissions.guard(app, GAME_ORIGIN);

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let win = null;
let ui = null; // WebContentsView da interface
let cfg = null;
let cfgPath = null;
let quitting = false;
let updater = null;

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
  host: null,        // a janela onde a página está: a do deck ou a das contas escondidas
  awake: false,      // fica na janela do deck mesmo escondida (carregando, ou recebendo os cliques do ULTRA)
  ultraDone: false,  // o ULTRA já foi posto (ou tirado) desde que a página carregou
  ultraBusy: false,  // o deck está clicando no menu do jogo (esses cliques não vão para o eco)
  ultraTries: 0,     // tentativas que falharam desde que a página carregou
  echoMuteUntil: 0,  // até quando os cliques desta conta são do eco (não repetem de novo)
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

const LINK_ERRORS = {
  taken: 'Essa conta já está vinculada a outro treinador.',
  has_link: 'Este treinador já tem uma conta vinculada.',
  denied: 'O vínculo foi cancelado.',
  fail: 'O site não respondeu. Tente de novo.',
  state: 'O pedido expirou. Tente de novo pelo painel de lives do jogo.',
};

/** O vínculo da Twitch/Kick pedido pelo jogo: abre numa janela com o login daquela conta do deck (ver link.js). */
function openLink(i, url) {
  if (!win) return;
  link.openLink({
    i, url, name: cfg.names[i], near: win, origin: GAME_ORIGIN, isGoogleLogin, onGoogle: () => googleBlocked(i),
    onDone: (r, site) => {
      if (!r || !win) return;
      if (r.linked) refreshLives();
      showBox(win, r.linked
        ? { type: 'info', icon: '🔗', title: 'Vínculo', buttons: ['OK'], message: `${site} vinculada na ${cfg.names[i]}.`, detail: 'O painel de lives do jogo se atualiza sozinho em até 2 minutos.' }
        : { type: 'warning', title: 'Vínculo', buttons: ['OK'], message: `Não deu para vincular a ${site} na ${cfg.names[i]}.`, detail: LINK_ERRORS[r.err] || LINK_ERRORS.state });
    },
  });
}

/**
 * O voto no TopIdle: a Conta 1 (a principal) segue no navegador normal da pessoa; as outras abrem cada uma na janela
 * dela, com o próprio login (ver vote.js).
 */
async function openVote(i, url) {
  if (i === 0) { openExternal(url); return; }
  try {
    await vote.openVote(app.getPath('userData'), i, url);
    flash(i, 'voto aberto na janela desta conta');
  } catch {
    // Sem abrir no navegador normal: lá está o login de outra conta, e o voto sairia por ela.
    showBox(win, {
      type: 'warning', title: 'Voto no TopIdle', buttons: ['OK'],
      message: `Não consegui abrir a janela de voto da ${cfg.names[i]}.`,
      detail: 'Para votar com cada conta separada, o deck precisa do Brave, do Google Chrome ou do Microsoft Edge instalado.',
    });
  }
}

// ---------------------------------------------------------------- interface

/** Vários pedidos seguidos viram um envio só. */
let statePending = false;
function sendState() {
  if (statePending) return;
  statePending = true;
  setImmediate(() => { statePending = false; sendStateNow(); });
}

function sendStateNow() {
  if (!ui || ui.webContents.isDestroyed()) return;
  ui.webContents.send('deck:state', {
    names: cfg.names,
    layout: cfg.layout,
    focused: cfg.focused,
    zoom: shownZoom(),
    muted: cfg.muted,
    off: cfg.off,
    echo: cfg.echo,
    ultra: cfg.ultra,
    livesShown: !!(liveCenter && liveCenter.showing()),
    livesOn: livesData && livesData.partners ? livesData.partners.filter((p) => p.live).length : null,
    reduceMotion: cfg.reduceMotion,
    gamer,
    scripts: scriptStore ? {
      count: scriptStore.list.filter((x) => x.enabled).length,
      updates: scriptStore.list.filter((x) => userscripts.newer(x.remoteVersion, x.meta.version)).length,
    } : { count: 0, updates: 0 },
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

/** Grava um instante depois do último ajuste, para o clique não esperar o disco. Ao fechar, grava na hora. */
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 500);
}

function saveNow() {
  clearTimeout(saveTimer);
  config.save(cfgPath, cfg);
}

/**
 * As contas que não estão à vista (atrás da ampliada no Foco, atrás das Lives, ou todas no Modo gamer) ficam numa janela que nunca aparece.
 * Lá elas seguem rodando como com o deck minimizado: o relógio e a conexão normais, mas 1 quadro por segundo em vez
 * de 30, o que corta uns dois terços do processador. Só setVisible(false) não basta: com outra conta à vista na mesma
 * janela, o Chromium continua desenhando todas.
 */
let parking = null;
function parkingWindow() {
  if (!parking || parking.isDestroyed()) parking = new BaseWindow({ show: false, width: 1280, height: 720, skipTaskbar: true, title: 'pokeAFK Deck (contas escondidas)' });
  return parking;
}

function layoutViews() {
  if (!win) return;
  const shown = (s) => s && s.visible && s.w >= 10 && s.h >= 10;
  const rect = (s) => ({ x: Math.round(s.x), y: Math.round(s.y), width: Math.round(s.w), height: Math.round(s.h) });
  // As escondidas guardam o tamanho da ampliada: sem tamanho, a página não tem onde pôr os botões.
  const ref = accounts.map((a) => a.slot).find(shown);
  const covered = gamer || !!(liveCenter && liveCenter.showing());
  const front = [];
  for (const a of accounts) {
    if (!a.view) continue;
    const on = shown(a.slot) && !covered;
    const size = shown(a.slot) ? a.slot : ref;
    const to = on || a.awake ? win : parkingWindow();
    if (a.host !== to) { to.contentView.addChildView(a.view); a.host = to; } // sai sozinha de onde estava
    if (size) a.view.setBounds(rect(size));
    a.view.setVisible(!!size);
    if (on) front.push(a.view);
  }
  // As contas à vista por cima das que só passaram para receber um clique; e as Lives, à mostra, por cima de tudo.
  const top = win.contentView.children.slice(-front.length || Infinity);
  if (front.length && !front.every((v) => top.includes(v))) for (const v of front) win.contentView.addChildView(v);
  if (liveCenter) liveCenter.raise();
  if (tour) tour.raise();
}

/** Traz a conta escondida para a janela (por baixo da que está à vista) enquanto precisar, ou a devolve. */
function setAwake(i, on) {
  if (accounts[i].awake === on) return;
  accounts[i].awake = on;
  layoutViews();
}

function resizeUi() {
  if (!win || !ui) return;
  const [width, height] = win.getContentSize();
  ui.setBounds({ x: 0, y: 0, width, height });
  if (tour) tour.fit();
}

// ---------------------------------------------------------------- contas

function effectiveZoom(i) {
  return cfg.layout === 'focus' && cfg.focused === i ? cfg.focusZoom : cfg.zoom;
}

function applyZoom(i) {
  const v = accounts[i].view;
  if (!v || v.webContents.isDestroyed()) return;
  const z = effectiveZoom(i);
  if (Math.abs(v.webContents.getZoomFactor() - z) > 0.001) v.webContents.setZoomFactor(z);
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

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function ensureDebugger(wc) {
  if (!wc.debugger.isAttached()) wc.debugger.attach('1.3');
}

/** Clique de verdade (como o do mouse) num ponto da página. */
async function clickAt(wc, pos) {
  ensureDebugger(wc);
  const at = { x: pos.x, y: pos.y, button: 'left' };
  await wc.debugger.sendCommand('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at, clickCount: 0 });
  await wc.debugger.sendCommand('Input.dispatchMouseEvent', { type: 'mousePressed', ...at, clickCount: 1 });
  await wc.debugger.sendCommand('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at, clickCount: 1 });
}

/**
 * Põe a conta no modo que o botão ⚡ ULTRA pede, pelo menu do próprio jogo (ver ultra.js). As contas vão ao mesmo
 * tempo; uma que esteja na tela de login fica para quando entrar (o vigia confere).
 */
let raiseChain = Promise.resolve();
async function applyUltra(i) {
  const a = accounts[i];
  const v = a.view;
  if (!v || v.webContents.isDestroyed() || a.ultraBusy || a.ultraDone) return;
  const wc = v.webContents;
  const want = cfg.ultra;
  a.ultraBusy = true;
  try {
    const state = await ultra.check(wc, want);
    if (state === 'fora') return;
    if (state === 'mudar') { setAwake(i, true); await wait(150); }
    let ok = state === 'pronta' || await ultra.apply(wc, want, clickAt);
    if (!ok && want === cfg.ultra && win && (!(a.slot && a.slot.visible) || liveCenter.showing() || gamer)) {
      // A conta coberta pode não receber o clique: vem para a frente, uma por vez, e o deck continua de onde parou.
      raiseChain = raiseChain.then(async () => {
        if (!win || wc.isDestroyed()) return;
        win.contentView.addChildView(v);
        await wait(150);
        ok = await ultra.apply(wc, want, clickAt).catch(() => false);
        layoutViews();
      }).catch(() => {});
      await raiseChain;
    }
    a.ultraDone = ok;
    if (!ok && ++a.ultraTries >= 2) {
      // Não insiste: clicar sem parar no jogo não ajuda.
      a.ultraDone = true;
      flash(i, 'não consegui mudar o ULTRA; faça pelo menu do jogo ou clique em ⚡ ULTRA de novo');
    }
  } catch {
    // Página trocando: a próxima carga (ou o vigia) tenta de novo.
  } finally {
    a.ultraBusy = false;
    if (a.view === v && !a.loading) setAwake(i, false);
    if (want !== cfg.ultra) { a.ultraDone = false; applyUltra(i); } // o botão mudou no meio do caminho
  }
}

function setStatus(i, status) {
  if (accounts[i].status === status) return;
  accounts[i].status = status;
  sendState();
}

let googleNoticeOpen = false;

/** A conta tentou entrar com Google: o deck não abre, e diz o porquê (uma janela por vez). */
async function googleBlocked(i) {
  const wc = accounts[i].view && accounts[i].view.webContents;
  // O clique no botão já pode ter saído da página do jogo: volta para ele.
  if (wc && !wc.isDestroyed() && !wc.getURL().startsWith(GAME_ORIGIN)) wc.loadURL(GAME_URL).catch(() => {});
  if (googleNoticeOpen || !win) return;
  googleNoticeOpen = true;
  try {
    await showBox(win, {
      type: 'info',
      icon: '🔒',
      title: 'Login com Google desligado',
      message: 'O deck não abre o login com Google.',
      detail: 'O Google não aceita login de conta Google dentro de apps como o deck, e várias contas Google '
        + 'entrando pelo mesmo app podem ser desativadas pelo Google.\n\n'
        + 'No deck, entre no pokeAFK com e-mail e senha (ou crie o treinador com e-mail e senha). '
        + 'Para jogar com a conta do Google, use o navegador.',
      buttons: ['Entendi'],
    });
  } finally {
    googleNoticeOpen = false;
  }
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
  view.setBackgroundColor('#0f1115');
  view.setVisible(false);
  a.view = view;
  a.startedAt = Date.now();
  a.status = '';
  a.retryDelay = 0;
  a.host = null;
  a.awake = true; // uma página que nunca apareceu não se monta direito: só descansa depois de carregar

  const wc = view.webContents;
  wc.setAudioMuted(!!cfg.muted[i]);

  wc.setWindowOpenHandler(({ url }) => {
    if (isGoogleLogin(url)) { googleBlocked(i); return { action: 'deny' }; }
    if (isToolUrl(url)) { openToolWindow(url); return { action: 'deny' }; }
    if (vote.isVoteUrl(url)) { openVote(i, url); return { action: 'deny' }; }
    if (link.isLinkUrl(url, GAME_ORIGIN)) { openLink(i, url); return { action: 'deny' }; }
    if (isInsideHost(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520, height: 720, autoHideMenuBar: true, backgroundColor: '#0f1115',
          title: `${cfg.names[i]} · login`,
        },
      };
    }
    openExternal(url);
    return { action: 'deny' };
  });

  const stopGoogle = (e, url) => {
    if (!isGoogleLogin(url)) return false;
    e.preventDefault();
    googleBlocked(i);
    return true;
  };
  wc.on('will-redirect', (e, url, _inPlace, isMainFrame) => { if (isMainFrame !== false) stopGoogle(e, url); });
  wc.on('will-navigate', (e, url) => {
    if (stopGoogle(e, url)) return;
    if (!isInsideHost(url)) {
      e.preventDefault();
      if (isToolUrl(url)) openToolWindow(url);
      else if (vote.isVoteUrl(url)) openVote(i, url);
      else if (link.isLinkUrl(url, GAME_ORIGIN)) openLink(i, url);
      else openExternal(url);
    }
  });

  wc.on('did-start-loading', () => { a.loading = true; sendState(); });
  wc.on('did-stop-loading', () => { a.loading = false; sendState(); });
  wc.on('dom-ready', () => {
    if (wc.getURL().startsWith(GAME_ORIGIN)) wc.insertCSS(GAME_CSS).catch(() => {});
  });
  wc.on('did-finish-load', () => {
    a.retryDelay = 0;
    setTimeout(() => { if (a.view === view && !a.ultraBusy) setAwake(i, false); }, 5000);
    if (a.status.startsWith('sem conexão')) setStatus(i, '');
    applyZoom(i);
    applyReduceMotion(i);
    // A conta que recarrega ou é ligada fica igual ao botão ⚡ ULTRA (o vigia aplica quando o jogo abrir): o jogo
    // lembra sozinho do Ultra, então com o botão desligado o deck tira a conta dele, e com o botão ligado põe.
    a.ultraDone = false;
    a.ultraTries = 0;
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

  // A leitura da 📊 Análise, se ligada, entra antes de a página abrir: a lista de Pokémon só vem uma vez, na entrada.
  Promise.resolve(cfg.analysis && analyzer.attach(i, wc)).then(() => { if (!wc.isDestroyed()) wc.loadURL(GAME_URL).catch(() => {}); });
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
  try { a.host.contentView.removeChildView(view); } catch { /* janela fechando */ }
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
  const { response } = await showBox(win, {
    type: 'warning',
    title: 'Apagar os dados da conta',
    message: `Apagar os dados de "${cfg.names[i]}"?`,
    detail:
      'Apagar o jogo: sai do pokeAFK nesta conta e apaga tudo o que o site guarda nela (login, cache, cookies). ' +
      'Você entra de novo com o nome e a senha.\n\n' +
      'Apagar tudo: o mesmo e os cookies de todos os sites (sai também do Google e do Discord nesta conta).',
    buttons: ['Cancelar', 'Apagar o jogo', 'Apagar tudo'],
    danger: [1, 2],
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

// Confere de 10 em 10 s se a conta está parada na tela de login: o campo de senha, ou o "Continuar como <nick>" da
// sessão salva. Também é ele que põe o ⚡ ULTRA na conta que acabou de entrar no jogo.
async function watchLogin() {
  for (let i = 0; i < N; i++) {
    const v = accounts[i].view;
    if (!v || v.webContents.isDestroyed()) continue;
    if (accounts[i].status.startsWith('sem conexão') || accounts[i].status.startsWith('a página caiu')) continue;
    try {
      const atLogin = await v.webContents.executeJavaScript(
        "!!document.querySelector('input[type=password], button[data-cont]')", false);
      setStatus(i, atLogin ? 'na tela de login' : '');
      if (!atLogin && !accounts[i].ultraDone) applyUltra(i);
    } catch { /* página trocando */ }
  }
}

// ---------------------------------------------------------------- eco

ipcMain.on('deck:echo', (event, raw) => {
  if (!cfg.echo) return;
  const from = accounts.findIndex((a) => a.view && a.view.webContents === event.sender);
  // Os cliques que o próprio deck dá (eco e ULTRA) também são "de verdade": não voltam em eco.
  if (from < 0 || accounts[from].ultraBusy || Date.now() < accounts[from].echoMuteUntil) return;
  // Só de jogo para jogo: nada de eco no login do Google/Discord (nem vindo dele, nem indo para ele).
  const inGame = (wc) => { try { return new URL(wc.getURL()).origin === GAME_ORIGIN; } catch { return false; } };
  if (!inGame(event.sender)) return;
  const click = echo.sanitize(raw);
  if (!click) return;
  const script = echo.locateScript(click);
  accounts.forEach(async (a, i) => {
    if (i === from || !a.view || a.view.webContents.isDestroyed()) return;
    // Só as contas à vista: uma conta coberta (atrás da ampliada, no foco) não recebe cliques.
    if (!(a.slot && a.slot.visible)) return;
    const wc = a.view.webContents;
    if (!inGame(wc)) return;
    try {
      const pos = await wc.executeJavaScript(script, false);
      if (!pos) { flash(i, 'eco: botão não está nesta tela'); return; }
      a.echoMuteUntil = Date.now() + 1000;
      await clickAt(wc, pos);
    } catch { /* página trocando */ }
  });
});

// ---------------------------------------------------------------- memória

/**
 * 🎮 Modo gamer, para jogar ou trabalhar em outra coisa: as contas e as lives seguem rodando, mas nada delas é desenhado,
 * e as páginas devolvem a memória que não estão usando. Não mexe na prioridade dos processos: medido com o processador
 * cheio, baixar a prioridade travava as lives e quase não ajudava o outro programa. Não fica salvo: o deck abre sem ele.
 */
let gamer = false;
function setGamer(on) {
  if (gamer === on) return;
  gamer = on;
  if (on) liveCenter.hide();
  layoutViews();
  sendState();
  if (on) setTimeout(() => { if (gamer) accounts.forEach((a) => freeMemory(a.view)); }, 1000);
}

function freeMemory(view) {
  if (!view || view.webContents.isDestroyed()) return;
  try {
    ensureDebugger(view.webContents);
    view.webContents.debugger.sendCommand('Memory.simulatePressureNotification', { level: 'critical' }).catch(() => {});
  } catch { /* DevTools aberto na conta */ }
}

function sendMetrics() {
  if (!ui || ui.webContents.isDestroyed() || !win || win.isMinimized()) return;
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

/** O zoom que o −/+ mexe: no Foco, o da conta ampliada; na Grade e nas Colunas, o de todas. */
const shownZoom = () => (cfg.layout === 'focus' ? cfg.focusZoom : cfg.zoom);

function setZoom(z) {
  if (cfg.layout === 'focus') cfg.focusZoom = config.clampZoom(z);
  else cfg.zoom = config.clampZoom(z);
  for (let i = 0; i < N; i++) applyZoom(i);
  save();
  sendState();
}

function setOff(i, off) {
  cfg.off[i] = !!off;
  if (off) stopAccount(i);
  else startAccount(i);
  if (liveCenter) liveCenter.accountsChanged();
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
    { label: 'Renomear…', click: () => { setGamer(false); liveCenter.hide(); ui.webContents.send('deck:rename', i); } },
    { label: 'Ampliar', enabled: on, click: () => setLayout('focus', i) },
    { type: 'separator' },
    { label: 'Recarregar', enabled: !!a.view, click: () => a.view && a.view.webContents.reload() },
    { label: 'Recarregar limpo (apaga o cache)', enabled: !!a.view, click: () => cleanReload(i) },
    { label: 'Apagar os dados da conta (entrar de novo)…', click: () => clearAccountData(i) },
    { type: 'separator' },
    { label: 'Scripts', submenu: scriptCommandsMenu(a.view && a.view.webContents) },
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
    label: `${Math.round(z * 100)}%`, type: 'radio', checked: Math.abs(shownZoom() - z) < 0.001,
    click: () => setZoom(z),
  })));
}

function toggleEcho() {
  cfg.echo = !cfg.echo;
  save();
  sendState();
}

function toggleMotion() {
  cfg.reduceMotion = !cfg.reduceMotion;
  for (let k = 0; k < N; k++) applyReduceMotion(k);
  save();
  sendState();
}

/** Liga ou desliga a leitura das contas para a 📊 Análise. Ligar recarrega as contas abertas; desligar, não. */
async function setAnalysis(on) {
  if (cfg.analysis === on) return;
  cfg.analysis = on;
  save();
  if (!on) { await analyzer.stop(); return; }
  await Promise.all(accounts.map(async (a, i) => {
    if (!a.view || a.view.webContents.isDestroyed()) return;
    const wc = a.view.webContents;
    await analyzer.attach(i, wc);
    if (cfg.analysis && !wc.isDestroyed()) wc.reload();
  }));
}

let askingAnalysis = false;
/** O botão 📊: na primeira vez, explica o que é lido e pergunta. */
async function openAnalysis() {
  if (!cfg.analysis) {
    if (askingAnalysis) return;
    askingAnalysis = true;
    const { response } = await showBox(win, {
      type: 'question', icon: '📊', title: 'Análise', buttons: ['Ligar a Análise', 'Agora não'], defaultId: 0, cancelId: 1,
      message: 'Ligar a Análise dos seus Pokémon?',
      detail: 'Mostra as melhores hunts, os melhores golpes, a comparação de dois Pokémon e o farm de shiny, com os Pokémon de cada conta.\n\n'
        + 'O deck lê o que o jogo já manda para o seu computador: Pokémon, insígnias, passes e o ritmo da caça. Não clica em nada, não guarda senha, dinheiro nem chat, e nada sai do seu computador.\n\n'
        + 'As contas abertas recarregam uma vez. Para desligar: menu ⋯.',
    }).finally(() => { askingAnalysis = false; });
    if (response !== 0 || !win) return;
    setAnalysis(true);
  }
  analyzer.open({ names: () => cfg.names, openExternal, tiers: () => tiersFrom(scriptStore) });
}

/** O ⋯ da barra de cima: o que se usa de vez em quando. */
function moreMenu() {
  return Menu.buildFromTemplate([
    { label: `Zoom ${cfg.layout === 'focus' ? 'da conta ampliada' : 'de todas as contas'}: ${Math.round(shownZoom() * 100)}%`, submenu: zoomMenu() },
    { type: 'separator' },
    { label: 'Eco: repetir meus cliques nas outras contas', type: 'checkbox', checked: cfg.echo, click: toggleEcho },
    { label: 'Menos animações no jogo', type: 'checkbox', checked: cfg.reduceMotion, click: toggleMotion },
    { label: 'Análise: ler os Pokémon das contas', type: 'checkbox', checked: cfg.analysis, click: () => (cfg.analysis ? setAnalysis(false) : openAnalysis()) },
    { type: 'separator' },
    { label: `Tela cheia (${IS_MAC ? '⌃⌘F' : 'F11'})`, type: 'checkbox', checked: win.isFullScreen(), click: toggleFullscreen },
    { label: 'Tutorial', click: () => { setGamer(false); tour.start(liveCenter.showing() ? 'lives' : 'deck'); } },
    { label: 'Pasta dos dados (não compartilhe)', click: () => shell.openPath(app.getPath('userData')) },
  ]);
}

function stepZoom(dir) {
  const cur = shownZoom();
  const steps = [0.5, 0.6, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5];
  let idx = steps.findIndex((z) => z >= cur - 0.001);
  if (idx < 0) idx = steps.length - 1;
  if (dir > 0) idx = Math.min(steps.length - 1, steps[idx] > cur + 0.001 ? idx : idx + 1);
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
      if (liveCenter && msg.stage) liveCenter.setArea(msg.stage);
      break;
    case 'layout': setGamer(false); liveCenter.hide(); setLayout(msg.layout, msg.focused); break;
    case 'toggle-focus':
      if (i < 0) break;
      // Com as Lives à mostra, clicar numa conta leva ao jogo dela.
      if (gamer || liveCenter.showing()) { setGamer(false); liveCenter.hide(); setLayout('focus', i); } else if (cfg.layout === 'focus' && cfg.focused === i) setLayout(cfg.prevLayout || 'grid');
      else setLayout('focus', i);
      break;
    case 'zoom': setZoom(Number(msg.value)); break;
    case 'zoom-step': stepZoom(msg.value > 0 ? 1 : -1); break;
    case 'zoom-menu': zoomMenu().popup({ window: win }); break;
    case 'more-menu': moreMenu().popup({ window: win }); break;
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
    case 'echo': toggleEcho(); break;
    case 'ultra':
      cfg.ultra = !cfg.ultra;
      for (let k = 0; k < N; k++) {
        accounts[k].ultraDone = false;
        accounts[k].ultraTries = 0;
        applyUltra(k);
      }
      save();
      sendState();
      break;
    case 'gamer': setGamer(!gamer); break;
    case 'lives': setGamer(false); if (liveCenter) liveCenter.toggle(); break;
    case 'scripts': openScriptsWindow(); break;
    case 'analysis': openAnalysis(); break;
    case 'script-menu':
      if (i >= 0 && accounts[i].view) Menu.buildFromTemplate(scriptCommandsMenu(accounts[i].view.webContents)).popup({ window: win });
      break;
    case 'check-update': if (updater) updater.check(true); break;
    default: break;
  }
});

// ---------------------------------------------------------------- lives

// Os parceiros ao vivo e o vínculo de cada conta, como no painel de lives do jogo. A cada 2 min (o jogo consulta no
// mesmo ritmo) e quando a tela de Lives abre ou pede. Aqui só lê; a tela e as lives ficam no livecenter.js.
let livesData = null;
let liveCenter = null; // a tela de Lives (ver livecenter.js)
let tour = null; // o tutorial (ver tour.js)
let livesBusy = false;
let livesAskedAt = 0;

function sendLives() {
  if (!livesData) livesData = { loading: false };
  if (liveCenter) liveCenter.onData(livesData);
  sendState();
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);

async function refreshLives() {
  if (livesBusy) return;
  livesBusy = true;
  if (livesData) livesData.loading = true; else livesData = { loading: true };
  sendLives();
  try {
    const results = await Promise.all(accounts.map(async (a, i) => {
      if (cfg.off[i]) return { state: 'off' };
      if (!a.view || a.view.webContents.isDestroyed()) return { state: 'wait' };
      const r = await withTimeout(a.view.webContents.executeJavaScript(lives.FETCH_SCRIPT, false).catch(() => null), 15000);
      return r && typeof r === 'object' ? r : { state: 'erro' };
    }));
    let partners = null;
    const list = results.map((r, i) => {
      const ok = r.state === 'ok' && r.data && typeof r.data === 'object';
      if (ok && !partners) partners = lives.cleanPartners(r.data.partners);
      return {
        name: cfg.names[i],
        state: ok ? 'ok' : (['off', 'login', 'fora', 'erro', 'wait'].includes(r.state) ? r.state : 'erro'),
        trainer: ok ? lives.trainerName(r.trainer) : '',
        links: ok ? lives.cleanLinks(r.data.links) : {},
        bonus: ok ? String(r.bonus || '').slice(0, 300) : '',
      };
    });
    livesData = {
      at: partners ? Date.now() : (livesData && livesData.at) || 0,
      partners: partners || (livesData && livesData.partners) || null,
      accounts: list,
      message: partners ? '' : 'Entre no jogo em pelo menos uma conta para ver as lives.',
      loading: false,
    };
  } finally {
    livesBusy = false;
    sendLives();
  }
}

ipcMain.on('lives:refresh', (event) => {
  if (!liveCenter || !liveCenter.fromUi(event)) return;
  // A tela pede ao abrir e no ⟳: no máximo uma consulta a cada 10 s; antes disso, manda o que já tem.
  if (Date.now() - livesAskedAt < 10000) { liveCenter.send(); return; }
  livesAskedAt = Date.now();
  refreshLives();
});

// ---------------------------------------------------------------- userscripts
// Os scripts .user.js (o formato do Tampermonkey) rodam nas contas pelo preload-game.js. Aqui ficam o que o
// navegador não faz: guardar os valores (um armazenamento só para as 4 contas e a janela do site do script), os
// pedidos de rede do GM_xmlhttpRequest (só para os sites do @connect), o menu de cada conta e a tela 🧩 Scripts.
let scriptStore = null;
let scriptsWin = null;
let toolWin = null; // o site de um script (ex.: keter45.github.io/pokeafk-tools), com o script rodando nele
const scriptPages = new Map(); // webContents.id → { wc, ids: Set, menu: [] }
const scriptErrors = new Map(); // id → última mensagem de erro
const xhrAborts = new Map(); // reqId → AbortController
let scriptsNeedReload = false;

/** As páginas do deck que podem rodar scripts: as contas e a janela do site. */
function isScriptHost(wc) {
  if (toolWin && !toolWin.isDestroyed() && toolWin.webContents === wc) return true;
  return accounts.some((a) => a.view && a.view.webContents === wc);
}

/** Um endereço fora do jogo onde um script ligado roda (o site do script): abre na janela do deck. */
function isToolUrl(url) {
  if (!scriptStore || !/^https:\/\//i.test(url)) return false;
  try { if (new URL(url).origin === GAME_ORIGIN) return false; } catch { return false; }
  return scriptStore.forUrl(url).length > 0;
}

function openToolWindow(url) {
  if (toolWin && !toolWin.isDestroyed()) {
    toolWin.webContents.loadURL(url).catch(() => {});
    if (toolWin.isMinimized()) toolWin.restore();
    toolWin.focus();
    return;
  }
  toolWin = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 480,
    minHeight: 360,
    title: 'Site do script',
    backgroundColor: '#0f1115',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'ui', 'icon.png'),
    webPreferences: {
      // Um perfil só para os sites dos scripts: o que o site guarda (os treinadores do Guia da Liga…) fica entre uma
      // vez e outra, separado das contas.
      partition: 'persist:ferramentas',
      preload: path.join(__dirname, 'preload-game.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  const wc = toolWin.webContents;
  wc.setWindowOpenHandler(({ url: to }) => {
    if (isToolUrl(to)) wc.loadURL(to).catch(() => {});
    else openExternal(to);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e, to) => {
    if (isToolUrl(to)) return;
    e.preventDefault();
    openExternal(to);
  });
  wc.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && (input.key === 'F11' || (IS_MAC && input.meta && input.control && input.key.toLowerCase() === 'f'))) {
      e.preventDefault();
      toolWin.setFullScreen(!toolWin.isFullScreen());
    }
  });
  toolWin.on('closed', () => { toolWin = null; });
  wc.loadURL(url).catch(() => {});
}

function scriptInfo(s) {
  const m = s.meta;
  return {
    name: m.name, namespace: m.namespace || '', version: m.version || '', description: m.description || '',
    author: m.author || '', homepage: m.homepageURL || m.homepage || '', updateURL: m.updateURL || '',
    downloadURL: m.downloadURL || '', matches: m.match, includes: m.include, excludes: m.exclude, grant: m.grant,
    connects: m.connect, 'run-at': m['run-at'] || 'document-idle', uuid: s.id,
  };
}

// A resposta vai no primeiro valor dado a returnValue: ele só recebe a lista pronta (ou [] quando não há script).
ipcMain.on('us:load', (event, url) => {
  const list = scriptStore && isScriptHost(event.sender) && typeof url === 'string' ? scriptStore.forUrl(url) : [];
  if (!list.length) { event.returnValue = []; return; }
  const wc = event.sender;
  const page = { wc, ids: new Set(list.map((s) => s.id)), menu: [] };
  if (!scriptPages.has(wc.id)) {
    wc.once('destroyed', () => scriptPages.delete(wc.id));
    wc.on('did-start-navigation', (_e, _u, inPlace, isMainFrame) => {
      if (isMainFrame && !inPlace && scriptPages.has(wc.id)) scriptPages.get(wc.id).menu = [];
    });
  }
  scriptPages.set(wc.id, page);
  event.returnValue = list.map((s) => ({
    id: s.id,
    code: s.code,
    runAt: s.meta['run-at'] || 'document-idle',
    values: scriptStore.valuesOf(s.id),
    info: scriptInfo(s),
    metaStr: (s.code.match(/\/\/\s*==UserScript==[\s\S]*?\/\/\s*==\/UserScript==/) || [''])[0],
    deckVersion: app.getVersion(),
  }));
});

const pageOf = (event, id) => {
  const page = scriptPages.get(event.sender.id);
  return page && page.wc === event.sender && page.ids.has(id) ? page : null;
};

ipcMain.on('us:set', (event, msg) => {
  if (!msg || typeof msg.id !== 'string' || typeof msg.key !== 'string' || !pageOf(event, msg.id)) return;
  const old = scriptStore.setValue(msg.id, msg.key, msg.value);
  for (const page of scriptPages.values()) {
    if (page.wc === event.sender || page.wc.isDestroyed() || !page.ids.has(msg.id)) continue;
    page.wc.send('us:changed', { id: msg.id, key: msg.key, old, value: msg.value });
  }
});

ipcMain.on('us:menu', (event, list) => {
  const page = scriptPages.get(event.sender.id);
  if (!page || page.wc !== event.sender || !Array.isArray(list)) return;
  page.menu = list.slice(0, 40).filter((m) => m && typeof m.key === 'string' && typeof m.name === 'string');
});

ipcMain.on('us:error', (event, msg) => {
  if (!msg || typeof msg.id !== 'string' || !pageOf(event, msg.id)) return;
  scriptErrors.set(msg.id, String(msg.message || '').slice(0, 300));
  sendScripts();
});

ipcMain.on('us:clipboard', (event, text) => {
  if (scriptPages.has(event.sender.id) && typeof text === 'string') clipboard.writeText(text.slice(0, 1e6));
});

ipcMain.on('us:open', (event, msg) => {
  if (!msg || typeof msg.id !== 'string' || !pageOf(event, msg.id)) return;
  const url = String(msg.url || '');
  if (!/^https?:\/\//i.test(url)) return;
  // Um .user.js é instalar ou atualizar (o "⬆ Atualizar" do script): pergunta antes, como o Tampermonkey.
  if (/\.user\.js(\?|#|$)/i.test(url)) { installFromUrl(url); return; }
  if (isToolUrl(url)) { openToolWindow(url); return; }
  try { if (new URL(url).origin === GAME_ORIGIN) return; } catch { return; }
  openExternal(url);
});

ipcMain.handle('us:xhr', async (event, req) => {
  if (!req || typeof req.id !== 'string' || !pageOf(event, req.id)) return { kind: 'error', error: 'sem permissão' };
  const s = scriptStore.get(req.id);
  let pageHost = '';
  try { pageHost = new URL(event.sender.getURL()).hostname; } catch { /* sem página */ }
  let target;
  try { target = new URL(req.url, event.sender.getURL()); } catch { return { kind: 'error', error: 'endereço inválido' }; }
  if (!(target.hostname === pageHost && target.protocol === 'https:') && !userscripts.canConnect(s.meta, target.href)) {
    return { kind: 'error', error: `${target.hostname} não está no @connect do script` };
  }
  const method = String(req.method || 'GET').toUpperCase();
  const headers = {};
  if (req.headers && typeof req.headers === 'object') {
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string' || typeof v === 'number') headers[k] = String(v);
  }
  const ctrl = new AbortController();
  xhrAborts.set(req.reqId, ctrl);
  const ms = Number(req.timeout) > 0 ? Math.min(Number(req.timeout), 120000) : 60000;
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, ms);
  try {
    const res = await net.fetch(target.href, {
      method,
      headers,
      body: ['GET', 'HEAD'].includes(method) ? undefined : req.data,
      signal: ctrl.signal,
      credentials: 'omit',
      cache: 'no-store',
    });
    const text = await res.text();
    return {
      kind: 'ok',
      status: res.status,
      statusText: res.statusText,
      headers: [...res.headers.entries()].map(([k, v]) => `${k}: ${v}`).join('\r\n'),
      text: text.length > 20e6 ? text.slice(0, 20e6) : text,
      finalUrl: res.url || target.href,
    };
  } catch (err) {
    return timedOut ? { kind: 'timeout' } : { kind: 'error', error: String((err && err.message) || err) };
  } finally {
    clearTimeout(timer);
    xhrAborts.delete(req.reqId);
  }
});

ipcMain.on('us:xhr-abort', (_e, reqId) => {
  const c = xhrAborts.get(reqId);
  if (c) c.abort();
});

/** Os comandos do menu dos scripts (⚙ Configurações, Abrir Guia da Liga…) na página desta conta. */
function scriptCommandsMenu(wc) {
  const page = wc && !wc.isDestroyed() ? scriptPages.get(wc.id) : null;
  const items = [];
  if (page && page.menu.length) {
    let last = '';
    for (const m of page.menu) {
      if (m.script !== last && page.menu.some((x) => x.script !== m.script)) {
        if (items.length) items.push({ type: 'separator' });
        items.push({ label: m.script, enabled: false });
      }
      last = m.script;
      items.push({ label: m.name, click: () => { if (!page.wc.isDestroyed()) page.wc.send('us:menu-run', m.key); } });
    }
  } else {
    items.push({ label: scriptStore && scriptStore.list.length ? 'Nenhum comando nesta página' : 'Nenhum script instalado', enabled: false });
  }
  items.push({ type: 'separator' }, { label: 'Gerenciar scripts…', click: () => openScriptsWindow() });
  return items;
}

// ---- a tela 🧩 Scripts

function scriptsData() {
  return {
    needReload: scriptsNeedReload,
    scripts: scriptStore.list.map((s) => ({
      id: s.id,
      enabled: s.enabled,
      name: s.meta.name,
      version: s.meta.version || '',
      description: s.meta.description || '',
      author: s.meta.author || '',
      homepage: s.meta.homepageURL || s.meta.homepage || '',
      matches: [...s.meta.match, ...s.meta.include],
      connects: s.meta.connect,
      remoteVersion: userscripts.newer(s.remoteVersion, s.meta.version) ? s.remoteVersion : '',
      canUpdate: !!(s.meta.downloadURL || s.meta.updateURL || s.sourceUrl),
      error: scriptErrors.get(s.id) || '',
    })),
  };
}

function sendScripts() {
  if (scriptsWin && !scriptsWin.isDestroyed()) scriptsWin.webContents.send('scripts:data', scriptsData());
  sendState();
}

function openScriptsWindow() {
  if (scriptsWin && !scriptsWin.isDestroyed()) {
    if (scriptsWin.isMinimized()) scriptsWin.restore();
    scriptsWin.focus();
    return;
  }
  scriptsWin = new BrowserWindow({
    width: 600,
    height: 680,
    minWidth: 440,
    minHeight: 400,
    title: 'Scripts',
    backgroundColor: '#0f1115',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'ui', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload-scripts.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  scriptsWin.loadFile(path.join(__dirname, 'scripts', 'index.html'));
  scriptsWin.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  scriptsWin.webContents.on('will-navigate', (e) => e.preventDefault());
  scriptsWin.on('closed', () => { scriptsWin = null; });
}

async function fetchText(url) {
  const res = await net.fetch(url, { cache: 'no-store', credentials: 'omit' });
  if (!res.ok) throw new Error(`o site respondeu ${res.status}`);
  const text = await res.text();
  if (text.length > 20e6) throw new Error('o arquivo é grande demais para um script');
  return text;
}

/** Confirma com a pessoa e instala (ou atualiza) um script. */
async function installCode(code, sourceUrl) {
  const meta = userscripts.parseMeta(code);
  if (!meta) throw new Error('Isto não é um userscript: falta o cabeçalho ==UserScript== com @name.');
  const old = scriptStore.get(userscripts.ScriptStore.idFor(meta));
  const sites = [...meta.match, ...meta.include].join('\n  ') || '(nenhum)';
  const conns = meta.connect.join(', ') || '(nenhum)';
  const parent = scriptsWin && !scriptsWin.isDestroyed() ? scriptsWin : win;
  const { response } = await showBox(parent, {
    type: 'question',
    icon: '🧩',
    title: old ? 'Atualizar script' : 'Instalar script',
    message: old
      ? `Atualizar "${meta.name}" de ${old.meta.version || '?'} para ${meta.version || '?'}?`
      : `Instalar "${meta.name}"${meta.version ? ' ' + meta.version : ''}?`,
    detail: `${meta.description ? meta.description + '\n\n' : ''}`
      + `${meta.author ? 'Autor: ' + meta.author + '\n' : ''}`
      + `${sourceUrl ? 'De: ' + sourceUrl + '\n' : ''}`
      + `\nRoda em:\n  ${sites}\n\nPode falar com: ${conns}\n\n`
      + 'Só instale scripts de quem você confia: eles leem as páginas das contas. O jogo também pode perceber que '
      + 'um script está instalado.',
    buttons: ['Cancelar', old ? 'Atualizar' : 'Instalar'],
    defaultId: 1,
    cancelId: 0,
  });
  if (response !== 1) return null;
  const s = scriptStore.install(code, sourceUrl);
  scriptErrors.delete(s.id);
  scriptsNeedReload = true;
  sendScripts();
  askReload(`"${meta.name}" ${old ? 'foi atualizado' : 'foi instalado'}.`);
  return s;
}

async function installFromUrl(url) {
  if (!/^https:\/\//i.test(url)) { scriptMessage('O link do script precisa começar com https://.'); return; }
  try {
    await installCode(await fetchText(url), url);
  } catch (err) {
    scriptMessage(`Não consegui instalar: ${err.message}`);
  }
}

function scriptMessage(text) {
  const parent = scriptsWin && !scriptsWin.isDestroyed() ? scriptsWin : win;
  showBox(parent, { type: 'warning', title: 'Scripts', message: text, buttons: ['OK'] });
}

/** Os scripts só mudam nas contas depois de recarregar: oferece fazer isso agora. */
async function askReload(what) {
  const parent = scriptsWin && !scriptsWin.isDestroyed() ? scriptsWin : win;
  const { response } = await showBox(parent, {
    type: 'info',
    icon: '🧩',
    title: 'Scripts',
    message: what,
    detail: 'O script muda nas contas quando elas recarregam. Recarregar agora? (A conta pode voltar para a tela '
      + '"Continuar como"; é só tocar em Continuar.)',
    buttons: ['Depois', 'Recarregar as contas'],
    defaultId: 1,
    cancelId: 0,
  });
  if (response === 1) reloadScriptPages();
}

function reloadScriptPages() {
  scriptsNeedReload = false;
  for (const a of accounts) if (a.view && !a.view.webContents.isDestroyed()) a.view.webContents.reload();
  if (toolWin && !toolWin.isDestroyed()) toolWin.webContents.reload();
  sendScripts();
}

async function checkScriptUpdates() {
  if (!scriptStore) return;
  const ask = [];
  for (const sc of [...scriptStore.list]) {
    const url = sc.meta.updateURL || sc.meta.downloadURL || sc.sourceUrl;
    if (!url || !/^https:\/\//i.test(url)) continue;
    try {
      const code = await fetchText(url);
      const meta = userscripts.parseMeta(code);
      if (!meta || meta.name !== sc.meta.name) continue;
      sc.remoteVersion = meta.version || '';
      // Código de outra pessoa nunca entra nas contas sem a pessoa deixar. O pokeAFK Tools pergunta uma vez por versão;
      // depois, e nos outros scripts, fica o ⬆ no 🧩 Scripts.
      if (isBundled(sc) && sc.enabled && sc.askedVersion !== sc.remoteVersion && userscripts.newer(meta.version, sc.meta.version)) {
        sc.askedVersion = sc.remoteVersion;
        ask.push([code, sc.sourceUrl]);
      }
    } catch { /* sem internet: tenta na próxima */ }
  }
  scriptStore.saveIndex();
  sendScripts();
  for (const [code, url] of ask) if (win) await installCode(code, url).catch(() => {});
}

// Scripts que vêm com o deck. Cada um é instalado uma vez só: se a pessoa remover, o deck não põe de volta.
const BUNDLED_SCRIPTS = [
  'https://raw.githubusercontent.com/keter45/pokeafk-tools/main/poke-tools.user.js',
];

/** Um script que vem com o deck (o pokeAFK Tools): quando sai versão nova, o deck pergunta se atualiza. */
const isBundled = (sc) => BUNDLED_SCRIPTS.includes(sc.sourceUrl);

const withLimit = (p, ms) => Promise.race([p, new Promise((_, reject) => setTimeout(() => reject(new Error('demorou')), ms))]);

/**
 * Na primeira vez, antes das contas: instala os scripts incluídos. Um que a pessoa removeu não volta (incluidos.json
 * guarda os que já foram instalados uma vez). As versões novas ficam com o checkScriptUpdates.
 */
async function installBundledScripts() {
  const fsx = require('fs');
  const file = path.join(app.getPath('userData'), 'scripts', 'incluidos.json');
  let done = [];
  try { done = JSON.parse(fsx.readFileSync(file, 'utf8')) || []; } catch { /* primeira vez */ }
  for (const url of BUNDLED_SCRIPTS) {
    if (done.includes(url)) continue;
    try {
      const code = await withLimit(fetchText(url), 8000);
      const meta = userscripts.parseMeta(code);
      if (!meta) continue;
      if (!scriptStore.get(userscripts.ScriptStore.idFor(meta))) scriptStore.install(code, url);
      done.push(url);
    } catch { /* sem internet: as contas abrem com o que já tem; tenta de novo depois */ }
  }
  try { fsx.writeFileSync(file, JSON.stringify(done, null, 2)); } catch { /* tenta de novo depois */ }
  sendScripts();
}

const fromScripts = (event) => scriptsWin && !scriptsWin.isDestroyed() && event.sender === scriptsWin.webContents;

ipcMain.on('scripts:action', async (event, msg) => {
  if (!fromScripts(event) || !msg || typeof msg !== 'object') return;
  const s = typeof msg.id === 'string' ? scriptStore.get(msg.id) : null;
  switch (msg.type) {
    case 'ready': sendScripts(); break;
    case 'install-url': if (typeof msg.url === 'string') await installFromUrl(msg.url.trim()); break;
    case 'install-file': {
      const r = await dialog.showOpenDialog(scriptsWin, {
        title: 'Escolha o script', properties: ['openFile'], filters: [{ name: 'Userscript', extensions: ['js'] }],
      });
      if (r.canceled || !r.filePaths[0]) break;
      try {
        await installCode(require('fs').readFileSync(r.filePaths[0], 'utf8'), '');
      } catch (err) {
        scriptMessage(`Não consegui instalar: ${err.message}`);
      }
      break;
    }
    case 'toggle':
      if (!s) break;
      scriptStore.setEnabled(s.id, !s.enabled);
      scriptsNeedReload = true;
      sendScripts();
      break;
    case 'remove': {
      if (!s) break;
      const { response } = await showBox(scriptsWin, {
        type: 'warning', title: 'Remover script', message: `Remover "${s.meta.name}"?`,
        detail: 'Apaga o script e as configurações que ele guardou no deck.',
        buttons: ['Cancelar', 'Remover'], danger: [1], defaultId: 0, cancelId: 0,
      });
      if (response !== 1) break;
      scriptStore.remove(s.id);
      scriptErrors.delete(s.id);
      scriptsNeedReload = true;
      sendScripts();
      break;
    }
    case 'update': {
      if (!s) break;
      const url = s.meta.downloadURL || s.meta.updateURL || s.sourceUrl;
      if (url) await installFromUrl(url);
      break;
    }
    case 'check': await checkScriptUpdates(); break;
    case 'reload': reloadScriptPages(); break;
    case 'open-home': if (s) openExternal(s.meta.homepageURL || s.meta.homepage || ''); break;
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
  scriptStore = new userscripts.ScriptStore(path.join(app.getPath('userData'), 'scripts'));
  // Versão nova do deck: confere 20 s depois de abrir e de 6 em 6 h, e pergunta antes de instalar.
  updater = new Updater(app.getPath('userData'), () => win);
  updater.start();

  const b = cfg.windowBounds;
  win = new BaseWindow({
    width: b ? b.width : 1400,
    height: b ? b.height : 900,
    x: b ? b.x : undefined,
    y: b ? b.y : undefined,
    minWidth: 800,
    minHeight: 500,
    title: 'pokeAFK Deck',
    backgroundColor: '#0f1115',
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
  ui.setBackgroundColor('#0f1115');
  win.contentView.addChildView(ui);
  resizeUi();
  ui.webContents.loadFile(path.join(__dirname, 'ui', 'index.html'));
  ui.webContents.on('before-input-event', (e, input) => handleShortcut(e, input));
  ui.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  ui.webContents.on('will-navigate', (e) => e.preventDefault());

  liveCenter = createLiveCenter({
    // O aviso refaz o atalho do menu Iniciar com a pasta temporária (ver shortcut.js); espera o Windows terminar.
    notified: () => setTimeout(fixIcon, 5000),
    cfg, save, accounts: N, isGoogleLogin, googleBlocked,
    getWindow: () => win,
    refresh: refreshLives,
    changed: sendState,
    toggled: () => {
      layoutViews();
      sendState();
      // Na primeira vez, um instante depois de a tela de Lives aparecer.
      if (liveCenter.showing() && !cfg.tourLives) setTimeout(() => { if (win && liveCenter.showing() && !cfg.tourLives) tour.start('lives'); }, 700);
    },
    onInput: handleShortcut,
  });

  tour = createTour({
    getWindow: () => win,
    page: (kind) => (kind === 'lives' ? liveCenter.page() : ui && { wc: ui.webContents, x: 0, y: 0 }),
    done: (kind) => {
      cfg[kind === 'lives' ? 'tourLives' : 'tour'] = true;
      save();
    },
    onInput: handleShortcut,
  });
  if (!cfg.tour) ui.webContents.once('did-finish-load', () => setTimeout(() => tour.start('deck'), 700));

  // O pokeAFK Tools vem instalado: na primeira vez, o deck baixa antes de abrir as contas (até 10 s), para o script
  // já rodar nelas. Sem internet, as contas abrem assim mesmo e o deck tenta de novo na próxima vez.
  installBundledScripts().finally(() => {
    if (!win) return;
    for (let i = 0; i < N; i++) if (!cfg.off[i]) startAccount(i);
  });

  win.on('resize', resizeUi);
  win.on('enter-full-screen', () => { resizeUi(); sendState(); });
  win.on('leave-full-screen', () => { resizeUi(); sendState(); });
  win.on('close', () => {
    quitting = true;
    liveCenter.destroy();
    tour.close();
    link.closeAll();
    for (const w of [scriptsWin, toolWin, parking]) if (w && !w.isDestroyed()) w.destroy();
    scriptStore.flushAll();
    updater.stop();
    cfg.maximized = win.isMaximized();
    if (!win.isMaximized() && !win.isFullScreen() && !win.isMinimized()) cfg.windowBounds = win.getBounds();
    saveNow();
  });
  win.on('closed', () => { win = null; ui = null; });

  setInterval(sendMetrics, 3000);
  // Mais atento enquanto falta pôr o ULTRA em alguma conta; depois, só o de sempre.
  let turn = 0;
  setInterval(() => { if (turn++ % 4 === 0 || (cfg.ultra && accounts.some((a) => a.view && !a.ultraDone))) watchLogin(); }, 2500);
  setTimeout(refreshLives, 20000);
  setInterval(refreshLives, 120000);
  // Versão nova dos scripts: confere ao abrir e de 6 em 6 h (atualizar é com a pessoa).
  setTimeout(checkScriptUpdates, 30000);
  setInterval(checkScriptUpdates, 6 * 3600 * 1000);
  // O tempo rodando no cabeçalho de cada conta.
  setInterval(sendState, 30000);
}

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

// No Windows, os avisos ("o streamer saiu do ar") precisam do id do app.
const APP_ID = 'io.pokeafk.deck.fan';
// Num perfil separado (testes), o atalho do deck de verdade fica como está.
const fixIcon = () => { if (!app.commandLine.hasSwitch('user-data-dir')) fixShortcut(APP_ID); };
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);

app.whenReady().then(() => {
  fixIcon();
  buildAppMenu();
  createWindow();
});

app.on('window-all-closed', () => app.quit());
