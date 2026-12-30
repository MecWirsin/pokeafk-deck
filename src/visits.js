// Os pontos parados: canais parceiros que não estão abertos no deck, mas onde a conta já tem pontos. Quando um bônus está
// acabando, o deck abre a página do chat do canal (a mesma do "abrir o chat em outra janela"), lê o saldo, resgata se der
// e fecha. É uma página por vez, sem vídeo nem imagens: não conta como assistir e não junta pontos, só gasta os que já há.
// Funciona com o canal fora do ar, porque o chat dele continua no lugar.
const { WebContentsView, session } = require('electron');
const bonus = require('./bonus');

const HOUR = 3600000;
const AGAIN = 12 * HOUR;     // canal fechado não junta pontos: só vale olhar de novo bem depois
const NONE_AGAIN = 24 * HOUR; // canal sem as recompensas do jogo
const FAIL_AGAIN = HOUR;     // a página não abriu ou não mostrou os pontos
const SIZE = { x: 0, y: 0, width: 1280, height: 800 }; // larga: numa janela estreita, a Kick mostra a versão de celular
const LOGIN_COOKIE = { twitch: ['https://www.twitch.tv', 'auth-token'], kick: ['https://kick.com', 'session_token'] };
const chatUrl = (platform, login) => (platform === 'kick'
  ? `https://kick.com/popout/${encodeURIComponent(login)}/chat`
  : `https://www.twitch.tv/popout/${encodeURIComponent(login)}/chat?popout=`);

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const within = (p, ms) => Promise.race([p.catch(() => null), wait(ms).then(() => null)]);

/**
 * O próximo canal a visitar numa conta, ou null. Primeiro os que já se sabe que pagam (com menos pontos sobrando, para
 * não gastar o maior saldo à toa), depois os nunca vistos, depois os vistos há mais tempo.
 */
function pickChannel({ partners, sites, kinds, rules, points, open, skip, now }) {
  const cheapest = (platform) => Math.min(...kinds.map((k) => bonus.COST[platform][k][rules[k]]));
  const rank = [];
  for (const p of partners) {
    const key = `${p.platform}:${p.login.toLowerCase()}`;
    if (!sites.includes(p.platform) || open.has(key) || (skip.get(key) || 0) > now) continue;
    const seen = points[key];
    if (!seen) { rank.push([1, 0, p, key]); continue; }
    const age = now - seen.at;
    if (seen.none) { if (age > NONE_AGAIN) rank.push([2, seen.at, p, key]); continue; }
    if (seen.n !== null && seen.n >= cheapest(p.platform)) rank.push([0, seen.n, p, key]);
    else if (age > AGAIN) rank.push([2, seen.at, p, key]);
  }
  rank.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return rank.length ? { platform: rank[0][2].platform, login: rank[0][2].login, key: rank[0][3] } : null;
}

/** A conta tem login no site? Só vê se o cookie existe, sem ler o que ele guarda. */
async function hasLogin(ses, platform) {
  const [url, name] = LOGIN_COOKIE[platform];
  return (await ses.cookies.get({ url, name }).catch(() => [])).length > 0;
}

function createVisitor({ world, args, prepare, allowed }) {
  let view = null;

  const run = (code, ms) => (view && !view.webContents.isDestroyed()
    ? within(view.webContents.executeJavaScriptInIsolatedWorld(world, [{ code }]), ms) : Promise.resolve(null));

  function close() {
    const v = view;
    view = null;
    if (v && !v.webContents.isDestroyed()) v.webContents.close();
  }

  /** O saldo da página, quando ele para de mudar; null se não apareceu. */
  async function balance() {
    let last = null;
    for (let n = 0; n < 20 && view; n++) {
      await wait(1000);
      const r = await run(bonus.pollScript(false), 4000);
      const now = r ? bonus.parseBalance(r.balance) : null;
      // O zero também é o que aparece antes de o saldo chegar: espera um pouco mais por ele.
      if (now !== null && now === last && (now > 0 || n >= 9)) return now;
      last = now;
    }
    return last;
  }

  /** Abre o chat do canal com o login da conta. choose(saldo) devolve o bônus a resgatar, ou null. */
  async function visit(i, target, choose) {
    if (view) return null;
    view = new WebContentsView({
      webPreferences: {
        partition: `persist:conta${i + 1}`, contextIsolation: true, sandbox: true, nodeIntegration: false,
        backgroundThrottling: false, images: false, additionalArguments: args,
      },
    });
    const wc = view.webContents;
    view.setBounds(SIZE);
    wc.setAudioMuted(true);
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    const stay = (e, to) => { if (!allowed(to)) e.preventDefault(); };
    wc.on('will-navigate', stay);
    wc.on('will-redirect', stay);
    prepare(wc);
    try {
      const opened = await within(wc.loadURL(chatUrl(target.platform, target.login)).then(() => true), 25000);
      if (!opened) return { state: 'nao-abriu' };
      const points = await balance();
      if (points === null) return { state: 'sem-pontos-na-pagina' };
      const job = choose(points);
      if (!job) return { state: 'visto', points };
      const r = (await run(bonus.redeemFor(target.platform, job), 45000)) || { state: 'sem-confirmacao' };
      return { state: r.state, points: r.state === 'ok' ? Math.max(0, points - job.cost) : points, job };
    } finally {
      close();
    }
  }

  return { visit, close, busy: () => !!view, owns: (id) => !!view && !view.webContents.isDestroyed() && view.webContents.id === id };
}

module.exports = { createVisitor, pickChannel, hasLogin, sessionOf: (i) => session.fromPartition(`persist:conta${i + 1}`), FAIL_AGAIN };
