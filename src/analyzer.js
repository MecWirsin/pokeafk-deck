// A janela 📊 Análise, a leitura das contas e o ritmo medido nas hunts. Só roda se a pessoa ligar (cfg.analysis).
// Recebe o que o reader.js leu (equipe, PC e o resumo da caçada) e manda para a janela, onde a conta é feita. Só lê:
// nada daqui clica ou manda algo para o jogo. O ritmo fica guardado no computador, em analise-ritmo.json.
const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const { attachReader } = require('./reader');
const gamedata = require('./gamedata');

const LIVE = 10000; // a janela aberta recebe novidades no máximo a cada 10 s

const readers = new Map(); // conta → { r, wc }
const states = new Map(); // conta → estado lido
const last = new Map(); // conta → última medida
let names = () => [];
let tiers = () => null;
let win = null;
const boosts = new Map(); // conta → XP por selvagem medido há pouco, para saber o bônus de XP dela
let pace = null; // "conta|hunt|pokémon|nível|golpes" → { ms, kills }
let paceDirty = false;
let timer = null;
let sent = [];

const paceFile = () => path.join(app.getPath('userData'), 'analise-ritmo.json');
function loadPace() {
  if (pace) return;
  try { pace = JSON.parse(fs.readFileSync(paceFile(), 'utf8')) || {}; } catch { pace = {}; }
  // Antes só a Conta 1 era lida e a chave não dizia a conta.
  for (const k of Object.keys(pace)) if (k.split('|').length === 4) { pace[`0|${k}`] = pace[k]; delete pace[k]; paceDirty = true; }
}
function savePace() {
  if (!paceDirty) return;
  paceDirty = false;
  fs.writeFile(paceFile(), JSON.stringify(pace), () => {});
}

const keyOf = (i, where, m) => `${i}|${where}|${m.uid}|${m.lv}|${[...(m.moves || [])].sort((a, b) => a - b).join('-')}`;

/** O jogo manda o total da caçada. A diferença entre dois totais, com o mesmo Pokémon na frente, é o ritmo dele. */
function measure(i, st) {
  const s = st.session;
  const lead = st.party[0];
  if (!s || !s.where || !lead) { last.delete(i); return; }
  const key = keyOf(i, s.where, lead);
  const was = last.get(i);
  if (was && was.key === key && s.ms === was.ms) return;
  last.set(i, { key, ms: s.ms, kills: s.kills, xp: s.monExp });
  if (!was || was.key !== key) return;
  const ms = s.ms - was.ms;
  const kills = s.kills - was.kills;
  if (ms <= 0 || ms > 10 * 60000 || kills < 0) return;
  loadPace();
  const p = pace[key] || (pace[key] = { ms: 0, kills: 0 });
  p.ms += ms;
  p.kills += kills;
  paceDirty = true;
  // O bônus muda (VIP, eventos): vale só o que é recente. A cada 400 selvagens o peso do antigo cai à metade.
  const xp = s.monExp - was.xp;
  if (!(xp > 0)) return; // no nível máximo ele não ganha XP: isso não diz nada do bônus da conta
  let b = boosts.get(i);
  if (!b || b.where !== s.where || b.lv !== lead.lv) b = { where: s.where, lv: lead.lv, kills: 0, xp: 0, before: b && b.kills >= 30 ? { ...b, before: null } : b && b.before };
  if (b.kills > 400) { b.kills /= 2; b.xp /= 2; }
  b.kills += kills;
  b.xp += xp;
  boosts.set(i, b);
}

function changed(i, st) {
  states.set(i, st);
  measure(i, st);
}
/** A conta fechou. Se ela já reabriu, a leitura nova fica. */
function forget(i, st) {
  if (states.get(i) !== st) return;
  states.delete(i);
  last.delete(i);
  boosts.delete(i);
}

/** Liga a leitura numa conta, antes de a página dela abrir. Se algo falhar, o jogo abre do mesmo jeito, sem a leitura. */
async function attach(i, wc) {
  const had = readers.get(i);
  if (had && had.wc === wc) return;
  try {
    const got = attachReader(wc, { onChange: (s) => { if (readers.get(i)?.wc === wc) changed(i, s); } });
    readers.set(i, { wc, got });
    const r = await Promise.race([got, new Promise((_, no) => setTimeout(() => no(new Error('a leitura demorou')), 3000))]);
    if (wc.isDestroyed()) return;
    changed(i, r.state);
    wc.once('destroyed', () => {
      if (readers.get(i)?.wc === wc) readers.delete(i);
      forget(i, r.state);
    });
  } catch (e) {
    if (readers.get(i)?.wc === wc) readers.delete(i);
    console.error('análise:', e.message);
  }
}

/** Desliga a leitura de todas as contas, sem mexer no jogo, e fecha a janela. */
async function stop() {
  const all = [...readers.values()];
  readers.clear();
  states.clear();
  last.clear();
  boosts.clear();
  savePace();
  if (win && !win.isDestroyed()) win.close();
  await Promise.all(all.map(({ got }) => got.then((r) => r.stop()).catch(() => {})));
}

/** Uma assinatura curta da equipe e do PC, para só mandar as listas de novo quando algo mudou nelas. */
const listSig = (st) => (st ? [...st.party, ...st.box].map((m) => `${m.uid}${m.lv}${m.moves}`).join() : '');

function send(full) {
  if (!win || win.isDestroyed()) return;
  loadPace();
  const accounts = names().map((name, i) => {
    const st = states.get(i);
    if (!st) { sent[i] = ''; return { name, on: false }; }
    const lead = st.party[0];
    const p = st.session && lead ? pace[keyOf(i, st.session.where, lead)] : null;
    const a = { name, on: true, lead: lead ? lead.uid : null, where: st.session ? st.session.where : null, pace: p || null, trainer: st.trainer ? st.trainer.lv : null, access: st.access };
    const b = boosts.get(i);
    a.boost = b && b.kills >= 30 ? b : (b && b.before) || null;
    // Os ritmos já medidos com os Pokémon da equipe, em qualquer hunt.
    const mine = st.party.map((m) => `|${m.uid}|`);
    a.paces = Object.fromEntries(Object.entries(pace).filter(([k]) => k.startsWith(`${i}|`) && mine.some((u) => k.includes(u))).map(([k, v]) => [k.slice(k.indexOf('|') + 1), v]));
    const sig = listSig(st);
    if (full || sig !== sent[i]) { a.party = st.party; a.box = st.box; sent[i] = sig; }
    return a;
  });
  win.webContents.send('analysis:data', full ? { accounts, tiers: tiers() } : { accounts });
}

/** O jogo mudou estes golpes: o ritmo medido antes com eles não serve mais. */
function dropPace(moves) {
  loadPace();
  const old = new Set(moves);
  for (const k of Object.keys(pace)) if (k.split('|')[4]?.split('-').some((m) => old.has(+m))) { delete pace[k]; paceDirty = true; }
}

/** Procura dados mais novos do jogo. Se chegaram, a janela abre de novo com eles. */
async function freshen() {
  const moves = await gamedata.refresh();
  if (moves) dropPace(moves);
  if (!win || win.isDestroyed()) return;
  if (moves) win.webContents.reload();
  else win.webContents.send('analysis:info', gamedata.current().info);
}

function open({ names: getNames, openExternal, tiers: getTiers }) {
  names = getNames;
  if (getTiers) tiers = getTiers;
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore();
    win.focus();
    return;
  }
  sent = [];
  win = new BrowserWindow({
    width: 960,
    height: 640,
    minWidth: 760,
    minHeight: 480,
    title: 'Análise',
    backgroundColor: '#0f1115',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'ui', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload-analysis.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, 'analysis', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.once('did-finish-load', freshen);
  timer = setInterval(() => { if (win && !win.isMinimized()) send(false); }, LIVE);
  win.on('closed', () => { win = null; clearInterval(timer); savePace(); gamedata.release(); });
}

ipcMain.on('analysis:game', (e) => { e.returnValue = win && !win.isDestroyed() && e.sender === win.webContents ? gamedata.current() : null; });
ipcMain.on('analysis:ready', (e) => { if (win && !win.isDestroyed() && e.sender === win.webContents) send(true); });
setInterval(savePace, 60000).unref();
app.on('before-quit', () => { if (paceDirty) { try { fs.writeFileSync(paceFile(), JSON.stringify(pace)); } catch { /* fica sem o último minuto */ } } });

module.exports = { open, attach, stop, changed, forget };
