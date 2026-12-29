// O que os sites abertos no deck podem pedir. Sem isto, o Electron aceita tudo sem perguntar: câmera, microfone,
// localização, tela, USB… Nada no jogo nem nas lives precisa disso, então só passa o que está nestas listas.
const ANY = new Set([
  'fullscreen', 'automatic-fullscreen', 'pointerLock', 'keyboardLock', 'clipboard-sanitized-write', 'mediaKeySystem',
  'persistent-storage', 'storage-access', 'top-level-storage-access', 'screen-wake-lock',
]);
// Só o jogo: os avisos dele e a rede do próprio computador (o widget do OBS do pokeAFK Tools fala com 127.0.0.1).
const GAME = new Set(['notifications', 'local-network', 'local-network-access', 'loopback-network']);

function allowed(permission, url, gameOrigin) {
  if (ANY.has(permission)) return true;
  if (!GAME.has(permission)) return false;
  try { return new URL(url).origin === gameOrigin; } catch { return false; }
}

/** Vale para todos os perfis: as contas, as lives, o vínculo e as janelas dos scripts. */
function guard(app, gameOrigin) {
  app.on('session-created', (ses) => {
    ses.setPermissionRequestHandler((wc, permission, done, details) => {
      done(allowed(permission, (details && details.requestingUrl) || (wc && wc.getURL()), gameOrigin));
    });
    ses.setPermissionCheckHandler((_wc, permission, origin) => allowed(permission, origin, gameOrigin));
  });
}

module.exports = { guard, allowed };
