// O deck.json: as preferências do deck entre uma execução e outra.
const fs = require('fs');
const path = require('path');

const ACCOUNTS = 4;

function clampZoom(z) {
  const n = Number(z);
  return Number.isFinite(n) ? Math.min(1.5, Math.max(0.5, n)) : 1;
}

function defaults() {
  return {
    names: Array.from({ length: ACCOUNTS }, (_, i) => `Conta ${i + 1}`),
    layout: 'grid',          // grid | columns | focus
    prevLayout: 'grid',      // para onde o "ampliar" volta
    focused: 0,
    zoom: 1,
    focusZoom: 1,            // zoom da conta ampliada no Foco (as outras ficam no zoom)
    muted: Array(ACCOUNTS).fill(false),
    off: Array(ACCOUNTS).fill(false),
    echo: false,
    ultra: false,
    reduceMotion: true,
    analysis: false,         // ler as contas para a janela 📊 Análise (desligado de fábrica)
    windowBounds: null,
    maximized: true,
    tour: false,             // já viu o tutorial do deck
    tourLives: false,        // e o da tela de Lives
    lives: cleanLives({}),
  };
}

/** O último saldo visto em cada canal: { "kick:canal": { at, n, none } } (none: o canal não tem as recompensas do jogo). */
function cleanPoints(o) {
  const list = Object.entries(o && typeof o === 'object' ? o : {})
    .filter(([k, v]) => /^(twitch|kick):[a-z0-9_][a-z0-9_.-]{0,39}$/.test(k) && v && Number.isFinite(v.at));
  return Object.fromEntries(list.slice(0, 200).map(([k, v]) => [k, { at: v.at, n: Number.isFinite(v.n) ? v.n : null, none: v.none === true }]));
}

/** A janela de Lives: a fila, a economia e o bônus automático (desligado de fábrica). */
function cleanLives(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const per = (list, fn) => Array.from({ length: ACCOUNTS }, (_, i) => fn(Array.isArray(list) ? list[i] : undefined));
  const kinds = (o, fn) => Object.fromEntries(['xp', 'loot', 'capture'].map((k) => [k, fn(o && o[k])]));
  return {
    eco: r.eco !== false,
    noAds: r.noAds !== false,
    queue: Array.isArray(r.queue)
      ? [...new Set(r.queue.filter((x) => typeof x === 'string' && /^(twitch|kick):[a-z0-9_][a-z0-9_.-]{0,39}$/.test(x)))].slice(0, 100) : [],
    auto: per(r.auto, Boolean),
    chest: r.chest === true,
    open: Object.fromEntries(['twitch', 'kick'].map((k) => [k, [0, 1, 2].includes(r.open && r.open[k]) ? r.open[k] : 2])), // lives por conta
    redeem: r.redeem === true,
    kick: r.kick !== false,        // resgatar também na Kick
    elsewhere: r.elsewhere === true, // usar os pontos parados nos canais que não estão abertos
    accepted: r.accepted === true,
    rules: per(r.rules, (o) => kinds(o, (h) => ([1, 3, 5, 10].includes(h) ? h : 0))),
    until: per(r.until, (o) => kinds(o, (t) => (Number.isFinite(t) ? t : 0))),
    points: per(r.points, cleanPoints),
    log: Array.isArray(r.log) ? r.log.filter((x) => x && Number.isFinite(x.at) && typeof x.text === 'string' && x.text.endsWith(': resgatado')).slice(0, 100) : [],
    diag: Array.isArray(r.diag) ? r.diag.slice(0, 40) : [], // o que não deu certo: não aparece na tela, fica para investigar
  };
}

/** Lista com exatamente 4 itens: um arquivo editado à mão não pode deixar menos. */
function fill(list, fallback) {
  return Array.from({ length: ACCOUNTS }, (_, i) =>
    Array.isArray(list) && i < list.length && list[i] !== null && list[i] !== undefined ? list[i] : fallback(i));
}

function load(file) {
  const d = defaults();
  let raw = {};
  let known = false; // quem já usava o deck antes do tutorial não precisa dele na abertura
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8')) || {};
    known = !('tour' in raw);
  } catch {
    raw = {};
  }
  const cfg = { ...d, ...raw };
  cfg.names = fill(raw.names, (i) => d.names[i]).map((n, i) => (typeof n === 'string' && n.trim() ? n.slice(0, 24) : d.names[i]));
  cfg.muted = fill(raw.muted, () => false).map(Boolean);
  cfg.off = fill(raw.off, () => false).map(Boolean);
  if (!['grid', 'columns', 'focus'].includes(cfg.layout)) cfg.layout = 'grid';
  if (!['grid', 'columns'].includes(cfg.prevLayout)) cfg.prevLayout = 'grid';
  cfg.focused = Number.isInteger(cfg.focused) ? Math.min(ACCOUNTS - 1, Math.max(0, cfg.focused)) : 0;
  cfg.zoom = clampZoom(cfg.zoom);
  cfg.focusZoom = clampZoom(cfg.focusZoom);
  cfg.echo = !!cfg.echo;
  cfg.ultra = !!cfg.ultra;
  cfg.reduceMotion = cfg.reduceMotion !== false;
  // Quem já usou a Análise (há ritmo medido guardado) continua com ela ligada.
  cfg.analysis = typeof raw.analysis === 'boolean' ? raw.analysis : fs.existsSync(path.join(path.dirname(file), 'analise-ritmo.json'));
  cfg.maximized = cfg.maximized !== false;
  const b = cfg.windowBounds;
  cfg.windowBounds = b && [b.x, b.y, b.width, b.height].every(Number.isFinite) ? b : null;
  cfg.lives = cleanLives(raw.lives);
  cfg.tour = known || cfg.tour === true;
  cfg.tourLives = known || cfg.tourLives === true;
  return cfg;
}

function save(file, cfg) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(cfg, null, 2));
  } catch {
    // Não conseguir salvar a preferência não pode derrubar o deck.
  }
}

module.exports = { ACCOUNTS, load, save, clampZoom };
