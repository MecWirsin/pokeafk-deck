// A tela de Lives, dentro da janela do deck: até 2 lives da Twitch e 2 da Kick por conta, tocando de verdade com o login
// da Twitch/Kick daquela conta (o mesmo
// perfil da conta: persist:contaN). Só a conta escolhida aparece; as outras seguem tocando escondidas, sem desenhar.
//
// O consumo: uma live aberta "crua" chega a 26 processos, quase todos de quadros invisíveis de empresas de rastreamento
// que a página carrega. Com a economia ligada, o deck corta esses quadros, põe a menor qualidade, mostra só o vídeo e
// devolve memória de tempos em tempos. O vídeo, os anúncios em vídeo e a contagem da Twitch ficam como são.
const path = require('path');
const { showBox } = require('./box');
const { BaseWindow, BrowserWindow, View, WebContentsView, Notification, ipcMain, screen, shell } = require('electron');
const lives = require('./lives');
const bonus = require('./bonus');
const visits = require('./visits');

const SITES = ['twitch', 'kick'];
const SITE_NAME = { twitch: 'Twitch', kick: 'Kick' };
const PER_SITE = 2; // a Twitch só conta pontos em 2 lives ao mesmo tempo por conta; na Kick, o mesmo número
const PER_ACCOUNT = SITES.length * PER_SITE;
/** Os quadros de cada site numa conta: Twitch em cima (0 e 1), Kick embaixo (2 e 3). */
const placesOf = (platform) => Array.from({ length: PER_SITE }, (_, n) => SITES.indexOf(platform) * PER_SITE + n);
// O JavaScript das páginas das lives em modo econômico de memória. Vale só para os processos delas, não para o jogo.
const LEAN = ['--js-flags=--optimize-for-size --max-semi-space-size=2'];
const WORLD = 1207;    // mundo isolado dos scripts do deck na página da live
const WATCH_HOSTS = ['twitch.tv', 'kick.com'];
// Quadros (iframes) que a página da live pode abrir com a economia ligada: os dela, os do login e os anúncios.
const FRAME_HOSTS = [
  'twitch.tv', 'ttvnw.net', 'jtvnw.net', 'twitchcdn.net', 'live-video.net', 'kick.com', 'amazon-adsystem.com',
  'arkoselabs.com', 'hcaptcha.com', 'cloudflare.com', 'recaptcha.net',
];
// Anúncios e rastreadores de terceiros nas páginas das lives (botão "Menos anúncios"). Os endereços da própria Twitch e da
// própria Kick ficam de fora: são os do vídeo, dos pontos e da contagem de quem assiste. O anúncio que a Twitch cola
// dentro do vídeo vem pelo mesmo caminho da live, então continua passando.
const AD_HOSTS = [
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'adtrafficquality.google', 'imasdk.googleapis.com',
  'googletagmanager.com', 'googletagservices.com', 'google-analytics.com', 'amazon-adsystem.com', 'adnxs.com', 'adsrvr.org',
  'criteo.com', 'criteo.net', 'rubiconproject.com', 'pubmatic.com', 'openx.net', 'casalemedia.com', 'taboola.com',
  'outbrain.com', 'moatads.com', 'scorecardresearch.com', 'quantserve.com', 'connect.facebook.net', 'analytics.tiktok.com',
  'hotjar.com', 'clarity.ms',
];
const ECO_CSS = {
  twitch: `
    .persistent-player, .video-player { position: fixed !important; inset: 0 !important; width: 100vw !important;
      height: 100vh !important; max-height: none !important; z-index: 9000 !important; transform: none !important; }
    .video-player :has(video), .video-player video { width: 100% !important; height: 100% !important; max-width: none !important;
      max-height: 100vh !important; aspect-ratio: auto !important; object-fit: contain !important; }
    .right-column, .right-column *, .top-nav, .top-nav * { visibility: hidden !important; }
    .side-nav, .channel-root__info, .chat-scrollable-area__message-container { display: none !important; }
    *, *::before, *::after { animation: none !important; transition: none !important; }`,
  kick: `
    #injected-channel-player { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important;
      max-height: none !important; z-index: 9000 !important; }
    #injected-channel-player :has(video), #injected-channel-player video { width: 100% !important; height: 100% !important;
      max-height: 100vh !important; aspect-ratio: auto !important; object-fit: contain !important; }
    #channel-chatroom, #sidebar-wrapper, nav, aside, #onetrust-consent-sdk { display: none !important; }
    *, *::before, *::after { animation: none !important; transition: none !important; }`,
};
// Na página inteira, só sai a lista de canais recomendados, para o vídeo e o chat ficarem maiores.
const PAGE_CSS = { twitch: '.side-nav { display: none !important; }', kick: '#sidebar-wrapper { display: none !important; }' };
const SLOT_WIDTH = 1250; // a largura que a página da live "vê", nos quadros e na página inteira
const PAGE_WIDTH = 1280;
const WARM = { width: 480, height: 300 };
const TICK = 20000;
const LOAD_GAP = 4000; // uma live por vez, para abrir várias não travar o computador

const under = (url, hosts) => {
  try {
    const host = new URL(url).hostname;
    return hosts.some((h) => host === h || host.endsWith('.' + h));
  } catch {
    return false;
  }
};
const within = (p, ms) => Promise.race([p.catch(() => null), new Promise((r) => { setTimeout(() => r(null), ms); })]);

function createLiveCenter({ cfg, save, accounts: N, getWindow, isGoogleLogin, googleBlocked, refresh, changed, toggled, onInput, notified }) {
  const L = cfg.lives;
  /** slots[conta][0 a 3] = { platform, login, view, page, sound, live, status, points, … } ou null */
  const slots = Array.from({ length: N }, () => Array(PER_ACCOUNT).fill(null));
  const filtered = new Set(); // sessões que já têm o corte dos quadros
  const blocked = new Map();  // "conta:bônus" → até quando não tentar de novo
  const doubtful = new Map(); // "conta:bônus" → resgates seguidos sem confirmação
  const skips = Array.from({ length: N }, () => new Map()); // por conta: "site:canal" → até quando não tentar lá
  const visiting = Array(N).fill('');  // o canal que está sendo verificado agora em cada conta
  let nextVisit = 0;                   // a conta da vez na verificação dos outros canais
  let win = null;     // a janela do deck
  let panel = null;   // a tela de Lives, por cima do jogo; nasce na primeira vez que abre
  let showing = false;
  let area = null;    // onde ela fica na janela: o espaço das contas, vindo da interface do deck
  let ui = null;
  let setup = null;   // a janela "Configurar lives"
  let warmer = null;
  let data = null;      // parceiros e contas, do main.js
  let selected = 0;
  let rects = Array(PER_ACCOUNT + 1).fill(null); // os quadros e, no fim, o quadro grande, vindos da interface
  let paused = false;
  let ticking = false;
  let loadTimer = null;
  const loadQueue = [];

  const alive = (s) => !!(s && s.view && !s.view.webContents.isDestroyed());
  const all = () => slots.flatMap((pair, i) => pair.map((s, k) => ({ s, i, k })).filter((x) => x.s));
  const keyOf = (s) => `${s.platform}:${s.login.toLowerCase()}`;
  const off = (i) => !!cfg.off[i];

  // -------------------------------------------------------------- interface

  function send() {
    changed();
    const to = [ui, setup].filter((x) => x && !(x.isDestroyed && x.isDestroyed()) && !x.webContents.isDestroyed());
    if (!to.length) return;
    const now = {
      ...(data || { loading: true }),
      selected, paused,
      names: cfg.names,
      off: cfg.off,
      cost: bonus.COST, open: L.open, eco: L.eco, noAds: L.noAds, queue: L.queue, auto: L.auto, chest: L.chest, redeem: L.redeem, kick: L.kick, elsewhere: L.elsewhere,
      checks: L.points.map((o, i) => checked(i, o)), rules: L.rules, until: L.until, active: slots.map((_, i) => activeInGame(i)), log: L.log,
      slots: slots.map((pair) => pair.map((s) => s && {
        platform: s.platform, login: s.login, page: s.page, sound: s.sound, live: s.live, status: s.status, points: s.points,
      })),
    };
    for (const x of to) x.webContents.send('lives:data', now);
  }

  const inGame = Array.from({ length: N }, () => ({ text: null, kinds: [], end: 0 }));

  /**
   * Acerta os tempos com o que o jogo mostra: vale também o bônus resgatado fora do deck. Só aumenta: logo depois de um
   * resgate o jogo ainda pode mostrar o tempo antigo, e diminuir faria o deck resgatar de novo. Texto igual ao da
   * última vez pode ser velho (no ULTRA o jogo para de desenhar), então não conta.
   */
  function syncBonus() {
    let changed = false;
    ((data && data.accounts) || []).forEach((a, i) => {
      if (!a || a.state !== 'ok' || !inGame[i] || a.bonus === inGame[i].text) return;
      const seen = lives.readBonus(a.bonus);
      inGame[i] = { text: a.bonus, kinds: seen ? seen.kinds : [], end: seen ? seen.end : 0 };
      if (!seen || seen.end - L.until[i][seen.kinds[0]] < 3 * 60000) return;
      L.until[i][seen.kinds[0]] = seen.end;
      changed = true;
    });
    if (changed) save();
  }

  /** Para a tela: os bônus que o jogo mostra ativos sem o deck saber até quando. */
  const activeInGame = (i) => (inGame[i].end > Date.now() ? inGame[i].kinds : []);

  /** Para a tela: quantos canais já têm o saldo conhecido nesta conta, o maior deles e o que está sendo visto agora. */
  function checked(i, o) {
    const total = ((data && data.partners) || []).filter((p) => sitesOf(i).includes(p.platform)).length;
    const known = Object.entries(o).filter(([k]) => sitesOf(i).includes(k.split(':')[0]));
    const best = known.filter(([, v]) => v.n > 0).sort((a, b) => b[1].n - a[1].n)[0];
    return { total, seen: Math.min(total, known.length), best: best ? { key: best[0], n: best[1].n } : null, now: visiting[i] };
  }

  /** Os sites onde esta conta pode resgatar: vinculados no jogo, e a Kick só com a opção dela ligada. */
  function sitesOf(i) {
    const acc = data && data.accounts && data.accounts[i];
    if (!acc || acc.state !== 'ok') return []; // sem vínculo no jogo, o bônus não chegaria
    return SITES.filter((p) => acc.links[p] && (p !== 'kick' || L.kick));
  }

  /** O registro da tela só tem os resgates que deram certo; o resto vai para o diag, que não aparece. */
  function log(i, text, ok) {
    const list = ok ? L.log : L.diag;
    list.unshift({ at: Date.now(), who: cfg.names[i], text });
    list.length = Math.min(list.length, ok ? 100 : 40);
    save();
  }

  /**
   * Tamanho e zoom das lives de um site numa conta. O zoom é um só para as duas, e elas precisam "ver" sempre uma janela
   * larga: é assim que a Twitch mostra o chat (com os pontos e o baú), e a Kick refaz o player, que não volta a tocar,
   * se a página passar por uma largura de celular. Por isso a escondida acompanha o zoom da que está em página inteira.
   */
  function fit(i, site, big) {
    const places = placesOf(site);
    const mine = places.filter((k) => alive(slots[i][k]));
    const r = big >= 0 ? rects[PER_ACCOUNT] : rects[places[0]];
    if (!mine.length || !r || (big >= 0 && !places.includes(big))) return;
    const zoom = Math.min(1, Math.max(0.25, r.width / (big >= 0 ? PAGE_WIDTH : SLOT_WIDTH)));
    const size = () => {
      for (const k of mine) {
        const to = k === big ? r : big < 0 ? rects[k] : rects[k] && {
          x: r.x, y: r.y, width: Math.round(SLOT_WIDTH * zoom), height: Math.round(rects[k].height * SLOT_WIDTH * zoom / rects[k].width),
        };
        if (to) slots[i][k].view.setBounds(to);
      }
    };
    // Nesta ordem, nem no meio da troca a página fica estreita.
    const grows = zoom > slots[i][mine[0]].view.webContents.getZoomFactor();
    if (grows) size();
    for (const k of mine) slots[i][k].view.webContents.setZoomFactor(zoom);
    if (!grows) size();
  }

  function layout() {
    if (!panel || win.isDestroyed()) return;
    const { width: w, height: h } = area || WARM;
    if (area) panel.setBounds(area);
    panel.setVisible(showing);
    ui.setBounds({ x: 0, y: 0, width: w, height: h });
    const shown = showing && win.isVisible() && !win.isMinimized();
    const big = slots[selected].findIndex((s) => s && s.page);
    for (let i = 0; i < N; i++) for (const site of SITES) fit(i, site, i === selected ? big : -1);
    for (const { s, i, k } of all()) {
      if (!alive(s)) continue;
      const mine = i === selected;
      const r = mine && big >= 0 ? (k === big ? rects[PER_ACCOUNT] : null) : rects[k];
      // As escondidas guardam o tamanho, mas não são desenhadas: é onde está a maior parte da economia de processador.
      // Uma página que nunca apareceu não toca. Até o vídeo começar, a live escondida deixa 2 pontinhos à vista no
      // canto da janela; depois some de vez e segue tocando.
      const front = shown && mine && !!r;
      const nursery = !shown && !s.warm;
      host(s, nursery ? warmWindow().contentView : panel);
      if (!front && !s.warm) {
        const size = s.view.getBounds();
        s.view.setBounds({ x: nursery ? 0 : w - 2, y: nursery ? 0 : h - 2, width: size.width, height: size.height });
      }
      s.view.setVisible(front || !s.warm);
    }
    if (warmer && !all().some(({ s }) => alive(s) && s.host === warmer.contentView)) { warmer.destroy(); warmer = null; }
  }

  /** Com a tela de Lives escondida ou o deck minimizado, a live nova começa nesta janelinha de 2 pontos, no canto da tela. */
  function warmWindow() {
    if (warmer && !warmer.isDestroyed()) return warmer;
    const a = screen.getPrimaryDisplay().workArea;
    warmer = new BaseWindow({
      x: a.x + a.width - 2, y: a.y + a.height - 2, width: 2, height: 2, minWidth: 1, minHeight: 1, show: false, frame: false,
      resizable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, backgroundColor: '#0f1115',
    });
    warmer.showInactive();
    return warmer;
  }

  function host(s, to) {
    if (s.host === to) return;
    if (s.host) s.host.removeChildView(s.view);
    to.addChildView(s.view);
    s.host = to;
  }

  // -------------------------------------------------------------- as lives

  function filterSession(ses) {
    if (filtered.has(ses)) return;
    filtered.add(ses);
    blockAds(ses);
    // Só vê pedidos de iframe, e só corta os das lives: o jogo, na mesma sessão, não é afetado.
    ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'], types: ['subFrame'] }, (d, cb) => {
      const mine = visitor.owns(d.webContentsId) || (L.eco && all().some(({ s }) => alive(s) && s.view.webContents.id === d.webContentsId));
      cb({ cancel: mine && !under(d.url, FRAME_HOSTS) && !isGoogleLogin(d.url) });
    });
  }

  /** O bloqueador: outro evento, só com os endereços de anúncio, para o jogo não passar por aqui. */
  function blockAds(ses) {
    ses.webRequest.onBeforeSendHeaders({ urls: AD_HOSTS.flatMap((h) => [`*://${h}/*`, `*://*.${h}/*`]) }, (d, cb) => {
      cb({ cancel: visitor.owns(d.webContentsId) || (L.noAds && all().some(({ s }) => alive(s) && s.view.webContents.id === d.webContentsId)) });
    });
  }

  const visitor = visits.createVisitor({
    world: WORLD, args: LEAN, prepare: (wc) => filterSession(wc.session), allowed: (url) => under(url, WATCH_HOSTS),
  });

  async function dress(s) {
    if (!alive(s)) return;
    const wc = s.view.webContents;
    const css = s.page ? PAGE_CSS : L.eco && ECO_CSS;
    if (s.css) { const k = s.css; s.css = null; await wc.removeInsertedCSS(k).catch(() => {}); }
    if (css && alive(s)) s.css = await wc.insertCSS(css[s.platform]).catch(() => null);
  }

  /** Abre a página inteira de uma live da conta, ou fecha (null). */
  function setPage(i, open) {
    for (const s of slots[i]) {
      if (!s || s.page === (s === open)) continue;
      s.page = s === open;
      if (!L.eco || !alive(s)) { dress(s); continue; }
      // Com a economia, a página inteira usa uma qualidade boa de ver, e o player só lê a qualidade ao abrir.
      s.status = 'carregando';
      s.seen = { time: -1, still: 0 };
      s.reloadedAt = Date.now();
      s.view.webContents.loadURL(lives.streamUrl(s.platform, s.login)).catch(() => {});
    }
  }

  function load(i, k) {
    const s = slots[i][k];
    if (!s || s.view || paused || !panel) return;
    const view = new WebContentsView({
      webPreferences: {
        partition: `persist:conta${i + 1}`,
        preload: path.join(__dirname, 'preload-slot.js'),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        // Escondida, a live continua tocando (os pontos só contam com a live tocando).
        backgroundThrottling: false,
        additionalArguments: L.eco ? LEAN : [],
      },
    });
    view.setBackgroundColor('#000000');
    view.setVisible(false);
    view.setBounds(rects[k] || { x: 0, y: 0, ...WARM });
    s.view = view;
    s.status = 'carregando';
    s.seen = { time: -1, still: 0 };
    s.warm = false;
    s.openedAt = Date.now();
    s.host = null; // o layout põe na janela certa
    const wc = view.webContents;
    filterSession(wc.session);
    wc.setAudioMuted(!s.sound);
    // Os anúncios tentam abrir janelas e redirecionar: nada disso sai daqui. Só a Twitch/Kick abre (o login delas).
    wc.setWindowOpenHandler(({ url: to }) => {
      if (isGoogleLogin(to)) { googleBlocked(i); return { action: 'deny' }; }
      if (under(to, WATCH_HOSTS)) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 720, autoHideMenuBar: true, backgroundColor: '#0f1115' } };
      return { action: 'deny' };
    });
    const stay = (e, to, main) => {
      if (main === false) return;
      if (isGoogleLogin(to)) { e.preventDefault(); googleBlocked(i); return; }
      if (!under(to, WATCH_HOSTS)) e.preventDefault();
    };
    wc.on('will-navigate', (e, to) => stay(e, to, true));
    wc.on('will-redirect', (e, to, _in, main) => stay(e, to, main));
    wc.on('dom-ready', () => { s.css = null; dress(s); });
    wc.on('did-finish-load', () => { layout(); setTimeout(() => trim(s), 45000); });
    wc.on('did-fail-load', (_e, code, _d, _u, main) => {
      if (!main || code === -3) return;
      s.status = 'sem conexão';
      send();
    });
    wc.on('render-process-gone', () => { if (s.view === view) { drop(s); s.status = 'a página caiu, abrindo de novo'; enqueue(i, k); send(); } });
    wc.loadURL(lives.streamUrl(s.platform, s.login)).catch(() => {});
    layout();
    send();
  }

  function enqueue(i, k) {
    if (!loadQueue.some(([a, b]) => a === i && b === k)) loadQueue.push([i, k]);
    if (loadTimer) return;
    const next = () => {
      const job = loadQueue.shift();
      if (!job) { loadTimer = null; return; }
      loadTimer = setTimeout(next, LOAD_GAP);
      load(...job);
    };
    next();
  }

  function drop(s) {
    const view = s && s.view;
    if (!view) return;
    s.view = null;
    s.css = null;
    try { s.host.removeChildView(view); } catch { /* janela fechando */ }
    s.host = null;
    if (!view.webContents.isDestroyed()) view.webContents.close();
  }

  function put(i, k, platform, login) {
    drop(slots[i][k]);
    slots[i][k] = { platform, login, view: null, page: false, sound: false, live: true, status: paused ? 'pausada' : 'na fila para abrir', points: null };
    if (!paused) enqueue(i, k);
  }

  function clear(i, k) {
    drop(slots[i][k]);
    slots[i][k] = null;
  }

  /** Devolve a memória que a página da live já não usa (a Twitch segura bastante). */
  async function trim(s) {
    if (!L.eco || !alive(s)) return;
    const d = s.view.webContents.debugger;
    if (d.isAttached()) return;
    try {
      d.attach('1.3');
      await d.sendCommand('Memory.simulatePressureNotification', { level: 'critical' });
    } catch { /* sem isso, só gasta um pouco mais */ } finally {
      try { d.detach(); } catch { /* já soltou */ }
    }
  }

  /** A pessoa escolheu uma live para uma conta: a fila dessa conta para, para não trocar o que ela abriu. */
  function openLive(i, platform, login) {
    if (!lives.streamUrl(platform, login) || off(i)) return;
    L.auto[i] = false;
    save();
    const pair = slots[i];
    const key = `${platform}:${login.toLowerCase()}`;
    if (!pair.some((s) => s && keyOf(s) === key)) {
      const places = placesOf(platform);
      const free = places.find((k) => !pair[k]);
      put(i, free !== undefined ? free : places[PER_SITE - 1], platform, login);
    }
    selected = i;
    layout();
    send();
  }

  /** A fila: nas contas com ela ligada, ficam tocando as lives mais altas de cada site que estão no ar (até 2 por site). */
  function applyQueue() {
    const partners = data && data.partners;
    if (!partners || !panel) return;
    const on = new Map(partners.filter((p) => p.live).map((p) => [keyOf(p), p]));
    const top = SITES.flatMap((site) => L.queue.filter((k) => on.has(k) && k.startsWith(`${site}:`)).slice(0, L.open[site]));
    for (let i = 0; i < N; i++) {
      if (off(i)) { for (let k = 0; k < PER_ACCOUNT; k++) clear(i, k); continue; }
      if (!L.auto[i]) continue;
      const pair = slots[i];
      for (let k = 0; k < PER_ACCOUNT; k++) if (pair[k] && !top.includes(keyOf(pair[k]))) clear(i, k);
      for (const key of top) {
        if (pair.some((s) => s && keyOf(s) === key)) continue;
        const p = on.get(key);
        put(i, placesOf(p.platform).find((k) => !pair[k]), p.platform, p.login);
      }
    }
    layout();
  }

  function onData(d) {
    data = d;
    syncBonus();
    if (d.partners && !d.loading) {
      const on = new Set(d.partners.filter((p) => p.live).map(keyOf));
      for (const { s, i } of all()) {
        const live = on.has(keyOf(s));
        if (live === s.live) continue;
        s.live = live;
        if (!live) {
          s.status = 'saiu do ar';
          if (!L.auto[i] && Notification.isSupported()) {
            const n = new Notification({ title: `${s.login} saiu do ar`, body: `A live que a ${cfg.names[i]} estava assistindo acabou. Escolha outra em 📺 Lives.` });
            n.on('click', show);
            n.on('show', () => { if (notified) notified(); });
            n.show();
          }
        }
      }
      applyQueue();
    }
    send();
  }

  // -------------------------------------------------------------- vigia, baú e resgate

  const run = (s, code, ms) => within(s.view.webContents.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]), ms);

  async function watch(i, s) {
    const r = await run(s, bonus.pollScript(L.chest && s.platform === 'twitch' && s.live), 8000);
    if (!r || !alive(s)) return;
    s.points = bonus.parseBalance(r.balance);
    if (s.points !== null) note(i, keyOf(s), { n: s.points });
    s.logged = r.logged;
    const moved = r.playing && r.time !== s.seen.time;
    s.seen.still = moved ? 0 : s.seen.still + 1;
    if (moved && s.seen.time > 0 && !s.warm) { s.warm = true; layout(); }
    s.seen.time = r.time;
    if (!s.live) s.status = 'saiu do ar';
    else if (r.gate) s.status = 'confirme a live em Página';
    else if (r.logged === false) s.status = `entre na ${s.platform === 'twitch' ? 'Twitch' : 'Kick'} em Página`;
    else if (moved) s.status = `tocando${r.height ? ` · ${r.height}p` : ''}`;
    else s.status = 'parada';
    if (s.page) return; // a pessoa está mexendo na página: não recarrega nem volta ao canal
    // Numa raid, a Twitch leva para outro canal: volta para o escolhido.
    const away = r.path.split('/')[1].toLowerCase() !== s.login.toLowerCase();
    const stuck = s.live && !r.gate && s.seen.still >= 4;
    if ((away || stuck) && Date.now() - (s.reloadedAt || s.openedAt) > 5 * 60000) {
      s.reloadedAt = Date.now();
      s.seen.still = 0;
      s.view.webContents.loadURL(lives.streamUrl(s.platform, s.login)).catch(() => {});
    }
  }

  /** Guarda o saldo visto num canal. O zero de um canal em que a conta nunca juntou pontos também vale: não volta lá à toa. */
  function note(i, key, { n = null, none = false }) {
    L.points[i][key] = { at: Date.now(), n, none };
  }

  const isBlocked = (i) => (kind) => (blocked.get(`${i}:${kind}`) || 0) > Date.now();

  /** O que fazer depois de uma tentativa de resgate, na live aberta ou na visita. */
  function settle(i, key, where, job, state) {
    const now = Date.now();
    const id = `${i}:${job.kind}`;
    if (state === 'ok') {
      L.until[i][job.kind] = Math.max(now, L.until[i][job.kind]) + job.hours * 3600000;
      doubtful.delete(id);
    } else if (state === 'sem-confirmacao') {
      // Pode ter dado certo: espera, e na segunda dúvida para, para não gastar pontos à toa.
      const n = (doubtful.get(id) || 0) + 1;
      doubtful.set(id, n);
      blocked.set(id, n >= 2 ? Infinity : now + 3600000);
    } else if (state === 'nao-achei') {
      note(i, key, { none: true });
      skips[i].set(key, now + 24 * 3600000);
    } else {
      skips[i].set(key, now + 15 * 60000); // só este canal espera: outro pode ter a recompensa
    }
    log(i, `+10% ${bonus.NAMES[job.kind]} por ${job.hours}h em ${where}: ${bonus.REDEEM_TEXT[state] || state}`, state === 'ok');
  }

  /** Resgata numa live aberta no deck, se alguma paga o que a conta precisa. */
  async function redeem(i) {
    const sites = sitesOf(i);
    for (const s of slots[i]) {
      if (!alive(s) || !sites.includes(s.platform) || !s.live || s.page || s.logged !== true) continue;
      const now = Date.now();
      if ((skips[i].get(keyOf(s)) || 0) > now) continue;
      const job = bonus.nextRedeem({
        platform: s.platform, rules: L.rules[i], until: L.until[i], balance: s.points, now, blocked: isBlocked(i),
      });
      if (!job) continue;
      const r = (await run(s, bonus.redeemFor(s.platform, job), 45000)) || { state: 'sem-confirmacao' };
      settle(i, keyOf(s), `${s.login} (${SITE_NAME[s.platform]})`, job, r.state);
      return; // um resgate por vez em cada conta
    }
  }

  /**
   * Os pontos parados: se um bônus está acabando e nenhuma live aberta paga, visita um canal fechado (ver visits.js).
   * Uma página por vez no deck todo, e nenhuma se nada precisa ser renovado.
   */
  async function lookElsewhere() {
    if (visitor.busy() || paused || !L.redeem || !L.elsewhere || !data || !data.partners) return;
    for (let n = 0; n < N; n++) {
      const i = (nextVisit + n) % N;
      if (off(i)) continue;
      const kinds = bonus.wanted({ rules: L.rules[i], until: L.until[i], now: Date.now(), blocked: isBlocked(i) });
      if (!kinds.length) continue;
      const ses = visits.sessionOf(i);
      const sites = [];
      for (const p of sitesOf(i)) if (await visits.hasLogin(ses, p)) sites.push(p);
      const open = new Set(slots[i].filter((s) => s && s.points !== null).map(keyOf));
      const to = visits.pickChannel({
        partners: data.partners, sites, kinds, rules: L.rules[i], points: L.points[i], open, skip: skips[i], now: Date.now(),
      });
      if (!to) continue;
      nextVisit = i + 1;
      visiting[i] = to.login;
      send();
      try {
        const r = await visitor.visit(i, to, (balance) => (paused || !L.redeem || !L.elsewhere || off(i) ? null : bonus.nextRedeem({
          platform: to.platform, rules: L.rules[i], until: L.until[i], balance, now: Date.now(), blocked: isBlocked(i),
        })));
        if (!r) return;
        if (r.points !== undefined) note(i, to.key, { n: r.points });
        else skips[i].set(to.key, Date.now() + visits.FAIL_AGAIN);
        if (r.job) settle(i, to.key, `${to.login} (${SITE_NAME[to.platform]})`, r.job, r.state);
        save();
      } finally {
        visiting[i] = '';
        send();
      }
      return;
    }
  }

  async function tick() {
    if (ticking || paused) return;
    ticking = true;
    try {
      for (const { s, i } of all()) if (alive(s) && s.status !== 'carregando' || (alive(s) && Date.now() - s.openedAt > 12000)) await watch(i, s);
      if (L.redeem) for (let i = 0; i < N; i++) await redeem(i);
    } finally {
      ticking = false;
      send();
    }
    lookElsewhere().catch(() => {}); // não espera: as lives seguem vigiadas enquanto um canal é visto
  }
  const timers = [setInterval(tick, TICK), setInterval(async () => { for (const { s } of all()) await trim(s); }, 10 * 60000)];

  /** Baú e resgate automáticos: na primeira vez, a pessoa confirma que entendeu o risco. */
  async function accept() {
    if (L.accepted) return true;
    const { response } = await showBox(setup || win, {
      type: 'warning', title: 'Baú e resgate automáticos', buttons: ['Entendi, ligar', 'Cancelar'], defaultId: 1, cancelId: 1,
      message: 'O deck vai clicar no baú e nas recompensas por você.',
      detail: 'Isso é automação, e a Twitch e a Kick podem punir a conta por isso, até com banimento. A live toca de verdade, mas o '
        + 'risco existe e é seu.\n\nO resgate gasta os pontos do canal. Ele só escolhe as recompensas do pokeAFK, pelo nome '
        + 'e pelo preço, e só quando falta menos de 1 hora do bônus anterior feito pelo deck.',
    });
    L.accepted = response === 0;
    save();
    return L.accepted;
  }

  // -------------------------------------------------------------- a tela

  /** A janela "Configurar lives", por cima do deck e no mesmo monitor. */
  function openSetup() {
    if (setup && !setup.isDestroyed()) { setup.focus(); return; }
    const b = win.getBounds();
    const a = screen.getDisplayMatching(b).workArea;
    const width = Math.min(860, a.width - 20);
    const height = Math.min(720, a.height - 50);
    const inside = (v, from, size, room) => Math.round(Math.max(from, Math.min(v, from + room - size)));
    setup = new BrowserWindow({
      parent: win, title: 'Configurar lives', width, height, minWidth: 640, minHeight: 420,
      x: inside(b.x + (b.width - width) / 2, a.x, width, a.width), y: inside(b.y + (b.height - height) / 2, a.y, height, a.height),
      autoHideMenuBar: true, minimizable: false, fullscreenable: false, backgroundColor: '#0f1115', icon: path.join(__dirname, 'ui', 'icon.png'),
      webPreferences: { preload: path.join(__dirname, 'preload-lives.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    setup.setMenuBarVisibility(false);
    setup.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    setup.webContents.on('will-navigate', (e) => e.preventDefault());
    setup.on('closed', () => { setup = null; });
    setup.loadFile(path.join(__dirname, 'lives', 'config.html'));
  }

  function closeSetup() { if (setup && !setup.isDestroyed()) setup.close(); }

  const reloadAll = () => { for (const x of all()) if (x.s.view) { drop(x.s); x.s.status = 'na fila para abrir'; enqueue(x.i, x.k); } };

  /** O que veio da janela de configuração, conferido item por item. */
  async function saveSetup(c) {
    if (!c || typeof c !== 'object') return;
    const list = (x) => (Array.isArray(x) ? x : []);
    L.queue = [...new Set(list(c.queue).filter((k) => typeof k === 'string' && lives.streamUrl(...k.split(':'))))].slice(0, 100);
    for (const site of SITES) if ([0, 1, 2].includes(c.open && c.open[site])) L.open[site] = c.open[site];
    for (let i = 0; i < N; i++) {
      L.auto[i] = list(c.auto)[i] === true;
      for (const kind of bonus.KINDS) {
        const h = (list(c.rules)[i] || {})[kind];
        const hours = bonus.HOURS.includes(h) ? h : 0;
        if (hours === L.rules[i][kind]) continue;
        L.rules[i][kind] = hours;
        blocked.delete(`${i}:${kind}`);
        doubtful.delete(`${i}:${kind}`);
      }
    }
    const reload = L.eco !== (c.eco === true) || L.noAds !== (c.noAds === true);
    L.eco = c.eco === true;
    L.noAds = c.noAds === true;
    L.kick = c.kick === true;
    L.elsewhere = c.elsewhere === true;
    if (!L.elsewhere) visitor.close();
    const agreed = (c.chest === true || c.redeem === true) && await accept();
    L.chest = agreed && c.chest === true;
    L.redeem = agreed && c.redeem === true;
    save();
    closeSetup();
    if (reload) reloadAll();
    applyQueue();
    send();
  }

  /** Mostra a tela de Lives no lugar do jogo, dentro da janela do deck. */
  function show() {
    const deck = getWindow();
    if (!deck || deck.isDestroyed()) return;
    if (!panel) {
      win = deck;
      panel = new View();
      panel.setBackgroundColor('#0f1115');
      ui = new WebContentsView({
        webPreferences: { preload: path.join(__dirname, 'preload-lives.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
      });
      ui.setBackgroundColor('#0f1115');
      panel.addChildView(ui);
      win.contentView.addChildView(panel);
      ui.webContents.loadFile(path.join(__dirname, 'lives', 'index.html'));
      ui.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      ui.webContents.on('will-navigate', (e) => e.preventDefault());
      ui.webContents.on('before-input-event', onInput);
      for (const ev of ['minimize', 'restore', 'show', 'hide']) win.on(ev, layout);
      if (data) applyQueue();
    }
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
    showing = true;
    raise();
    layout();
    ui.webContents.focus();
    toggled();
  }

  /** Volta ao jogo: as lives seguem tocando, sem desenhar. */
  function hide() {
    if (!showing) return;
    showing = false;
    closeSetup();
    layout();
    toggled();
  }

  /** As contas do jogo vêm para a frente ao trocar de layout: com as Lives à mostra, elas voltam para cima. */
  function raise() {
    if (showing && win.contentView.children.at(-1) !== panel) win.contentView.addChildView(panel);
  }

  function destroy() {
    timers.forEach(clearInterval);
    visitor.close();
    closeSetup();
    clearTimeout(loadTimer);
    loadQueue.length = 0;
    // Fechar a janela não fecha as páginas de dentro dela: sem isto, as lives seguiriam na memória.
    for (const { s, i, k } of all()) { if (alive(s)) s.view.webContents.close(); slots[i][k] = null; }
    if (ui && !ui.webContents.isDestroyed()) ui.webContents.close();
    if (warmer && !warmer.isDestroyed()) warmer.destroy();
    warmer = null;
    showing = false;
    panel = null;
    ui = null;
    win = null;
  }

  function setPaused(on) {
    paused = on;
    for (const { s, i, k } of all()) {
      if (on) { drop(s); s.page = false; s.status = 'pausada'; } else enqueue(i, k);
    }
    if (on) { loadQueue.length = 0; visitor.close(); }
  }

  const rect = (r) => (r && [r.x, r.y, r.width, r.height].every(Number.isFinite) && r.width > 40 && r.height > 40
    ? { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) } : null);

  async function action(m) {
    const i = Number.isInteger(m.i) && m.i >= 0 && m.i < N ? m.i : selected;
    const k = Number.isInteger(m.k) && m.k >= 0 && m.k < PER_ACCOUNT ? m.k : 0;
    const s = slots[i][k];
    switch (m.type) {
      case 'layout': rects = Array.from({ length: PER_ACCOUNT + 1 }, (_, n) => rect(Array.isArray(m.rects) ? m.rects[n] : null)); layout(); return;
      case 'select': selected = i; layout(); break;
      case 'open': openLive(i, m.platform, String(m.login)); return;
      case 'browser': { const url = lives.streamUrl(m.platform, m.login); if (url) shell.openExternal(url); return; }
      case 'close': L.auto[i] = false; clear(i, k); layout(); break;
      case 'reload': if (s) { drop(s); s.status = 'na fila para abrir'; enqueue(i, k); } break;
      case 'sound': if (s) { s.sound = !s.sound; if (alive(s)) s.view.webContents.setAudioMuted(!s.sound); } break;
      case 'page':
        if (!s) return;
        setPage(i, s.page ? null : s);
        layout();
        break;
      case 'pause': setPaused(!paused); break;
      case 'game': hide(); return;
      case 'close-all':
        L.auto.fill(false);
        for (const x of all()) clear(x.i, x.k);
        layout();
        break;
      case 'config': openSetup(); return;
      case 'config-close': closeSetup(); return;
      case 'config-save': await saveSetup(m.c); return;
      case 'auto': L.auto[i] = !L.auto[i]; applyQueue(); break;
      default: return;
    }
    save();
    send();
  }

  const fromUi = (e) => [ui, setup].some((x) => x && x.webContents && !x.webContents.isDestroyed() && e.sender === x.webContents);
  ipcMain.on('lives:action', (e, m) => { if (fromUi(e) && m && typeof m === 'object') action(m); });
  /** A qualidade em que o player da live começa: a menor na economia, uma boa na página inteira, livre sem economia. */
  ipcMain.on('slot:quality', (e) => {
    const x = L.eco && all().find(({ s }) => alive(s) && s.view.webContents === e.sender);
    e.returnValue = !x ? 0 : x.s.page ? 720 : 160;
  });

  return {
    /** O botão 📺 Lives: abre a tela ou volta ao jogo. */
    toggle: () => { if (showing) hide(); else { show(); refresh(); } },
    hide,
    raise,
    showing: () => showing,
    /** A página da tela de Lives e o canto dela na janela, para o tutorial apontar os botões. */
    page: () => ui && showing && { wc: ui.webContents, x: area ? area.x : 0, y: area ? area.y : 0 },
    setArea: (r) => { area = rect(r); layout(); },
    onData,
    send,
    fromUi,
    /** Uma conta foi desligada: as lives dela fecham junto. */
    accountsChanged: () => { applyQueue(); send(); },
    destroy,
  };
}

module.exports = { createLiveCenter };
