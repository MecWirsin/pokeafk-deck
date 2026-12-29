// Os userscripts do deck (o formato .user.js do Tampermonkey), sem extensão de navegador.
// Ficam na pasta "scripts" dos dados do deck: index.json com a lista, <id>.user.js com o código e
// <id>.values.json com o que o script guardou (GM_setValue). O armazenamento é um só para as 4 contas e as janelas
// do deck, como o do Tampermonkey é um só para todas as abas: é assim que o "Monitor de contas" vê as 4 contas.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const GRANTS = [
  'GM_getValue', 'GM_setValue', 'GM_deleteValue', 'GM_listValues', 'GM_addValueChangeListener',
  'GM_removeValueChangeListener', 'GM_registerMenuCommand', 'GM_unregisterMenuCommand', 'GM_xmlhttpRequest',
  'GM_openInTab', 'GM_info', 'GM_addStyle', 'GM_setClipboard', 'unsafeWindow',
];

/** Lê o cabeçalho ==UserScript== (null se o arquivo não é um userscript). */
function parseMeta(code) {
  const m = String(code).match(/\/\/\s*==UserScript==([\s\S]*?)\/\/\s*==\/UserScript==/);
  if (!m) return null;
  const meta = { match: [], include: [], exclude: [], grant: [], connect: [], require: [], resource: [] };
  for (const line of m[1].split(/\r?\n/)) {
    const t = line.match(/^\s*\/\/\s*@([\w:-]+)(?:\s+(.*?))?\s*$/);
    if (!t) continue;
    const key = t[1];
    const value = (t[2] || '').trim();
    if (Array.isArray(meta[key])) meta[key].push(value);
    else if (!(key in meta)) meta[key] = value;
  }
  if (!meta.name) return null;
  return meta;
}

/** Compara versões "2.14.1" > "2.9" (número a número). */
function newer(a, b) {
  const pa = String(a || '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pb = String(b || '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  }
  return false;
}

const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');

/** @match no formato do Chrome: esquema://host/caminho, com * no host (só no começo) e no caminho. */
function matchPattern(pattern, url) {
  if (pattern === '<all_urls>') return /^(https?|file):/.test(url);
  const m = pattern.match(/^(\*|https?|file):\/\/(\*|\*\.[^/*]+|[^/*]+)?(\/.*)$/);
  if (!m) return false;
  let u;
  try { u = new URL(url); } catch { return false; }
  const scheme = u.protocol.slice(0, -1);
  if (m[1] === '*' ? !['http', 'https'].includes(scheme) : m[1] !== scheme) return false;
  const host = m[2] || '';
  if (host !== '*' && host !== '') {
    if (host.startsWith('*.')) {
      const base = host.slice(2);
      if (u.hostname !== base && !u.hostname.endsWith('.' + base)) return false;
    } else if (u.hostname !== host) return false;
  }
  const re = new RegExp('^' + m[3].split('*').map(esc).join('.*') + '$');
  return re.test(u.pathname + u.search);
}

/** @include/@exclude: um glob com * (ou /regex/). */
function matchGlob(glob, url) {
  if (glob.length > 2 && glob.startsWith('/') && glob.endsWith('/')) {
    try { return new RegExp(glob.slice(1, -1)).test(url); } catch { return false; }
  }
  return new RegExp('^' + glob.split('*').map(esc).join('.*') + '$').test(url);
}

function runsOn(meta, url) {
  if (meta.exclude.some((g) => matchGlob(g, url))) return false;
  return meta.match.some((p) => matchPattern(p, url)) || meta.include.some((g) => matchGlob(g, url));
}

/** O GM_xmlhttpRequest só fala com os sites do @connect (e o do próprio script), como no Tampermonkey. */
function canConnect(meta, url) {
  let u;
  try { u = new URL(url); } catch { return false; }
  if (!['http:', 'https:'].includes(u.protocol)) return false;
  const host = u.hostname;
  const allowed = meta.connect.map((c) => c.trim().toLowerCase()).filter(Boolean);
  if (allowed.includes('*')) return true;
  if (allowed.includes('localhost') && ['localhost', '127.0.0.1', '[::1]'].includes(host)) return true;
  return allowed.some((c) => host === c || host.endsWith('.' + c));
}

class ScriptStore {
  constructor(root) {
    this.root = root;
    fs.mkdirSync(root, { recursive: true });
    this.indexPath = path.join(root, 'index.json');
    this.list = [];
    this.values = new Map(); // id → objeto com os valores
    this.saveTimers = new Map();
    try {
      const raw = JSON.parse(fs.readFileSync(this.indexPath, 'utf8'));
      if (Array.isArray(raw)) this.list = raw.filter((s) => s && typeof s.id === 'string' && /^[a-f0-9]{16}$/.test(s.id));
    } catch { /* primeira vez */ }
    for (const s of this.list) {
      try {
        s.code = fs.readFileSync(path.join(root, `${s.id}.user.js`), 'utf8');
        s.meta = parseMeta(s.code);
      } catch { s.meta = null; }
    }
    this.list = this.list.filter((s) => s.meta);
  }

  saveIndex() {
    const plain = this.list.map(({ id, enabled, sourceUrl, installedAt, remoteVersion, askedVersion }) =>
      ({ id, enabled, sourceUrl, installedAt, remoteVersion, askedVersion }));
    fs.writeFileSync(this.indexPath, JSON.stringify(plain, null, 2));
  }

  /** O id fica o mesmo entre versões: nome + namespace. */
  static idFor(meta) {
    return crypto.createHash('sha256').update(`${meta.namespace || ''}\n${meta.name}`).digest('hex').slice(0, 16);
  }

  get(id) {
    return this.list.find((s) => s.id === id) || null;
  }

  /** Instala ou atualiza (mesmo nome e namespace). Os valores guardados ficam. */
  install(code, sourceUrl) {
    const meta = parseMeta(code);
    if (!meta) throw new Error('Isto não é um userscript: falta o cabeçalho ==UserScript== com @name.');
    const id = ScriptStore.idFor(meta);
    fs.writeFileSync(path.join(this.root, `${id}.user.js`), code);
    let s = this.get(id);
    if (!s) {
      s = { id, enabled: true, installedAt: Date.now() };
      this.list.push(s);
    }
    s.code = code;
    s.meta = meta;
    s.sourceUrl = sourceUrl || s.sourceUrl || '';
    s.remoteVersion = '';
    this.saveIndex();
    return s;
  }

  remove(id) {
    this.list = this.list.filter((s) => s.id !== id);
    for (const ext of ['.user.js', '.values.json']) {
      try { fs.unlinkSync(path.join(this.root, id + ext)); } catch { /* já não existe */ }
    }
    this.values.delete(id);
    this.saveIndex();
  }

  setEnabled(id, on) {
    const s = this.get(id);
    if (!s) return;
    s.enabled = !!on;
    this.saveIndex();
  }

  /** Os scripts ligados que rodam nesta página. */
  forUrl(url) {
    return this.list.filter((s) => s.enabled && runsOn(s.meta, url));
  }

  valuesOf(id) {
    if (!this.values.has(id)) {
      let v = {};
      try { v = JSON.parse(fs.readFileSync(path.join(this.root, `${id}.values.json`), 'utf8')) || {}; } catch { /* nada guardado */ }
      this.values.set(id, v);
    }
    return this.values.get(id);
  }

  /** Grava um valor (undefined apaga). Devolve o valor antigo. */
  setValue(id, key, value) {
    const v = this.valuesOf(id);
    const old = v[key];
    if (value === undefined) delete v[key];
    else v[key] = value;
    clearTimeout(this.saveTimers.get(id));
    this.saveTimers.set(id, setTimeout(() => this.flush(id), 500));
    return old;
  }

  flush(id) {
    clearTimeout(this.saveTimers.get(id));
    this.saveTimers.delete(id);
    if (!this.values.has(id) || !this.get(id)) return;
    const file = path.join(this.root, `${id}.values.json`);
    fs.writeFileSync(file + '.tmp', JSON.stringify(this.values.get(id)));
    fs.renameSync(file + '.tmp', file);
  }

  flushAll() {
    for (const id of [...this.saveTimers.keys()]) this.flush(id);
  }
}

module.exports = { ScriptStore, parseMeta, newer, runsOn, canConnect, matchPattern, GRANTS };
