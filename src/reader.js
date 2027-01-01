// Leitura (só leitura) do que o jogo já manda para o computador: equipe, PC, caçada e XP.
//
// O jogo conversa com o servidor por um WebSocket que fica num Worker. O deck só escuta as mensagens que CHEGAM: não
// manda nada, não muda a página nem clica. De cada mensagem ficam só os campos da lista abaixo; o resto (chat, nome,
// moedas e o "token" de login, que vem na mesma mensagem da equipe) é descartado na hora e nunca é guardado.

const MON = ['uid', 'dex', 'form', 'lv', 'exp', 'hp', 'ivs', 'nature', 'moves', 'tmMoves', 'eggMoves', 'tutorMoves', 'shiny', 'starSign', 'labLevel', 'goldenCandy', 'arceusSeed'];
const SESSION = ['ms', 'kills', 'exp', 'monExp', 'shareExp', 'vipExp', 'vipMonExp', 'bonusExp', 'bonusMonExp', 'where'];

const pick = (o, keys) => {
  const out = {};
  for (const k of keys) if (o[k] !== undefined) out[k] = o[k];
  return out;
};
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const mons = (list) => (Array.isArray(list) ? list.filter((m) => isObj(m) && m.uid !== undefined).map((m) => pick(m, MON)) : []);

/** As listas chegam inteiras no começo e depois só com o que mudou: { set, del, hp, order }. */
function mergeMons(old, patch) {
  if (Array.isArray(patch)) return mons(patch);
  if (!isObj(patch)) return old;
  const byUid = new Map(old.map((m) => [m.uid, m]));
  for (const uid of Array.isArray(patch.del) ? patch.del : []) byUid.delete(uid);
  for (const m of mons(patch.set)) byUid.set(m.uid, m);
  for (const [uid, hp] of Array.isArray(patch.hp) ? patch.hp : []) if (byUid.has(uid)) byUid.set(uid, { ...byUid.get(uid), hp });
  if (!Array.isArray(patch.order)) return [...byUid.values()];
  return patch.order.map((uid) => byUid.get(uid)).filter(Boolean);
}

const emptyState = () => ({ party: [], box: [], trainer: null, hunt: null, session: null, access: null });

/** O que libera hunts: as insígnias por região e os passes de viagem. Da mochila, só os nomes dos passes. */
function readAccess(st, me) {
  const nums = (v) => (Array.isArray(v) ? v.filter(Number.isInteger) : null);
  const a = st.access || { badges: {}, passes: [] };
  const badges = { ...a.badges };
  if (nums(me.badges)) badges.hoenn = nums(me.badges);
  for (const [r, v] of Object.entries(isObj(me.badgesBy) ? me.badgesBy : {})) if (nums(v)) badges[r] = nums(v);
  const got = Object.entries(isObj(me.bag) ? me.bag : {}).filter(([k, n]) => k.endsWith('-pass') && n > 0).map(([k]) => k);
  st.access = { badges, passes: [...new Set([...a.passes, ...got])], bag: a.bag || isObj(me.bag) };
}

/** Aplica uma mensagem do jogo ao estado. Devolve true se algo que interessa mudou. */
function applyMessage(st, m) {
  if (!isObj(m)) return false;
  const me = isObj(m.me) ? m.me : {};
  const trainer = () => { if (isObj(me.trainer)) st.trainer = { ...st.trainer, ...pick(me.trainer, ['lv', 'exp']) }; };
  switch (m.t) {
    case 'welcome':
      Object.assign(st, emptyState());
      st.party = mons(me.party);
      st.box = mons(m.box || me.box);
      trainer();
      if (isObj(m.me)) readAccess(st, me);
      if (isObj(m.inst) && m.inst.hunt) st.hunt = String(m.inst.hunt);
      return true;
    case 'me': {
      const party = m.party || me.party;
      const box = m.box || me.box;
      if (party) st.party = mergeMons(st.party, party);
      if (box) st.box = mergeMons(st.box, box);
      trainer();
      const access = me.badges || me.badgesBy || me.bag;
      if (access) readAccess(st, me);
      return !!(party || box || me.trainer || access);
    }
    case 'entered': st.hunt = m.hunt ? String(m.hunt) : null; return true;
    case 'left': st.hunt = null; return true;
    case 'analyzer': st.session = isObj(m.s) ? pick(m.s, SESSION) : null; return true;
    default: return false;
  }
}

// Filtro barato antes do JSON.parse: a maioria das mensagens é movimento e golpe, que não interessam aqui.
const WANTED = /"t":"(?:welcome|me|entered|left|analyzer)"/;

function feed(st, text) {
  if (typeof text !== 'string' || !WANTED.test(text)) return false;
  let data;
  try { data = JSON.parse(text); } catch { return false; }
  let changed = false;
  for (const m of Array.isArray(data) ? data : [data]) changed = applyMessage(st, m) || changed;
  return changed;
}

/**
 * Liga a leitura numa página do jogo. `origin` limita de que servidor as mensagens valem.
 * Tem de ligar ANTES de a página abrir: a lista completa só vem uma vez, na entrada.
 */
async function attachReader(wc, { onChange = () => {}, onFrame = null, isGame = (url) => /^wss:\/\/([\w-]+\.)*pokeafk\.io(?::\d+)?\//.test(url) } = {}) {
  const dbg = wc.debugger;
  if (!dbg.isAttached()) dbg.attach('1.3');
  const st = emptyState();
  const sockets = new Set();
  const workers = new Set();
  const send = (method, params, sid) => dbg.sendCommand(method, params, sid).catch(() => {});
  const net = { maxTotalBufferSize: 0, maxResourceBufferSize: 0 };

  const onMessage = (_e, method, p, sid) => {
    if (method === 'Network.webSocketFrameReceived') {
      if (!sockets.has(`${sid}|${p.requestId}`) || p.response.opcode !== 1) return;
      const text = p.response.payloadData;
      if (onFrame) onFrame(text);
      if (feed(st, text)) onChange(st);
    } else if (method === 'Network.webSocketCreated') {
      if (isGame(p.url)) sockets.add(`${sid}|${p.requestId}`);
    } else if (method === 'Network.webSocketClosed') {
      sockets.delete(`${sid}|${p.requestId}`);
    } else if (method === 'Target.attachedToTarget') {
      // O alvo nasce parado: liga a escuta (só em Worker) e solta. Solta sempre, senão o jogo travaria.
      const go = async () => {
        if (p.targetInfo.type === 'worker') { workers.add(p.sessionId); await send('Network.enable', net, p.sessionId); }
        await send('Runtime.runIfWaitingForDebugger', {}, p.sessionId);
      };
      go();
    } else if (method === 'Target.detachedFromTarget') {
      workers.delete(p.sessionId);
    }
  };
  dbg.on('message', onMessage);
  // Só os Workers: um quadro de outro site (o captcha do login) ficaria parado para sempre se entrasse aqui.
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true, filter: [{ type: 'worker' }, { exclude: true }] });
  return {
    state: st,
    stop: async () => {
      dbg.removeListener('message', onMessage);
      await Promise.all([...workers].map((w) => send('Network.disable', {}, w)));
      await send('Target.setAutoAttach', { autoAttach: false, waitForDebuggerOnStart: false, flatten: true });
    },
  };
}

module.exports = { attachReader, applyMessage, mergeMons, emptyState, feed };
