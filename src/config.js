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
    windowBounds: null,
    maximized: true,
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
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8')) || {};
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
  cfg.maximized = cfg.maximized !== false;
  const b = cfg.windowBounds;
  cfg.windowBounds = b && [b.x, b.y, b.width, b.height].every(Number.isFinite) ? b : null;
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
