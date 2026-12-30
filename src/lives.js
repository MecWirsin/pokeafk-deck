// Lives dos streamers parceiros do pokeAFK (Twitch e Kick), só para ver.
// O deck lê o que o próprio jogo mostra no painel dele de lives: quem está ao vivo, quantas pessoas assistem e quais
// contas têm a Twitch e a Kick vinculadas. As lives em si tocam na janela do livecenter.js.

const PLATFORMS = ['twitch', 'kick'];
const LOGIN = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,39}$/;

/**
 * Roda na página do jogo de uma conta (mesma origem, com o login dela). Faz a mesma consulta que o jogo faz a cada
 * 2 min no painel de lives e devolve a resposta, ou o motivo de não ter.
 */
const FETCH_SCRIPT = `(async () => {
  if (location.origin !== 'https://pokeafk.io') return { state: 'fora' };
  let login = null;
  try { login = JSON.parse(localStorage.getItem('pokeidle.login') || 'null'); } catch {}
  if (!login || typeof login.name !== 'string' || typeof login.token !== 'string') return { state: 'login' };
  try {
    const r = await fetch('/api/auth/live/links', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: login.name, token: login.token }),
      cache: 'no-store',
    });
    if (!r.ok) return { state: r.status === 401 || r.status === 403 ? 'login' : 'erro' };
    const icon = document.querySelector('.hud-live-ic.on'); // o jogo escreve ali os bônus de live ativos
    return { state: 'ok', trainer: login.name, data: await r.json(), bonus: icon ? icon.title : '' };
  } catch { return { state: 'erro' }; }
})()`;

function cleanPartners(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const p of list) {
    if (!p || !PLATFORMS.includes(p.platform) || typeof p.login !== 'string' || !LOGIN.test(p.login)) continue;
    const key = `${p.platform}:${p.login.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      platform: p.platform,
      login: p.login,
      live: p.live === true,
      viewers: Number.isFinite(Number(p.viewers)) ? Math.max(0, Math.round(Number(p.viewers))) : 0,
    });
  }
  // Ao vivo primeiro, com mais gente assistindo em cima (como no jogo).
  return out.sort((a, b) => Number(b.live) - Number(a.live) || b.viewers - a.viewers || a.login.localeCompare(b.login));
}

function cleanLinks(list) {
  const links = {};
  if (!Array.isArray(list)) return links;
  for (const l of list) {
    if (l && PLATFORMS.includes(l.platform) && typeof l.login === 'string' && LOGIN.test(l.login)) links[l.platform] = l.login;
  }
  return links;
}

const BONUS = { xp: 'XP', loot: 'Drop', capture: 'Captura' };

/**
 * Os bônus de live que o jogo diz estarem ativos: "Bônus de live: +10% XP, +10% Drop (1h 05min)". O tempo é o do
 * primeiro, que é o que acaba por último. Em outro idioma ou formato, devolve null.
 */
function readBonus(text, now = Date.now()) {
  const m = /Bônus de live: ([^()]+) \((?:(\d+)h )?(\d+) ?min\)/.exec(typeof text === 'string' ? text : '');
  if (!m) return null;
  const kinds = m[1].split(',').map((x) => Object.keys(BONUS).find((k) => x.trim() === `+10% ${BONUS[k]}`)).filter(Boolean);
  const end = now + (Number(m[2] || 0) * 60 + Number(m[3])) * 60000;
  return kinds.length && end > now ? { kinds, end } : null;
}

/** O endereço da live, só da Twitch ou da Kick. */
function streamUrl(platform, login) {
  if (typeof login !== 'string' || !LOGIN.test(login)) return null;
  if (platform === 'twitch') return `https://www.twitch.tv/${encodeURIComponent(login)}`;
  if (platform === 'kick') return `https://kick.com/${encodeURIComponent(login)}`;
  return null;
}

const trainerName = (s) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N}_ .-]/gu, '').slice(0, 30) : '');

module.exports = { FETCH_SCRIPT, cleanPartners, cleanLinks, readBonus, streamUrl, trainerName };
