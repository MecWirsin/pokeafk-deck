// O voto no TopIdle de cada conta, numa janela separada do navegador (Windows e Mac).
// O TopIdle só entra com Google ou Discord, e o Google não aceita login dentro de app com navegador embutido. Por
// isso o voto abre no Brave (ou Chrome/Edge) de verdade, em modo de app (sem abas nem barra de endereço, como uma
// janela do deck), com uma pasta de perfil só daquela conta: cada conta fica com o próprio login, separado do
// navegador normal da pessoa. Quem entra e quem vota é a pessoa: o deck só abre.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

function isVoteUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && (u.hostname === 'topidle.com' || u.hostname.endsWith('.topidle.com'));
  } catch {
    return false;
  }
}

/**
 * Onde os navegadores que aceitam perfil separado costumam estar, na ordem de preferência (o Edge por último:
 * no Windows ele entra sozinho com a conta da Microsoft em todo perfil novo).
 */
function candidates(platform = process.platform, env = process.env, home = os.homedir()) {
  if (platform === 'win32') {
    const roots = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA].filter(Boolean);
    return ['BraveSoftware\\Brave-Browser\\Application\\brave.exe', 'Google\\Chrome\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe']
      .flatMap((rel) => roots.map((r) => path.win32.join(r, rel)));
  }
  if (platform === 'darwin') {
    return ['Brave Browser', 'Google Chrome', 'Microsoft Edge']
      .flatMap((n) => ['/Applications', path.posix.join(home, 'Applications')].map((r) => path.posix.join(r, `${n}.app`, 'Contents', 'MacOS', n)));
  }
  return [];
}

const findBrowser = () => candidates().find((f) => fs.existsSync(f)) || null;

/** Abre o voto da conta i na janela dela. Rejeita se não há navegador compatível ou se ele não abriu. */
function openVote(dataDir, i, url) {
  return new Promise((resolve, reject) => {
    if (!isVoteUrl(url)) { reject(new Error('endereço de voto inválido')); return; }
    const browser = findBrowser();
    if (!browser) { reject(new Error('sem navegador compatível')); return; }
    const profile = path.join(dataDir, 'voto', `conta${i + 1}`);
    fs.mkdirSync(profile, { recursive: true });
    const child = spawn(browser, [
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1000,760',
      `--app=${new URL(url).href}`,
    ], { detached: true, stdio: 'ignore' });
    child.once('error', reject);
    child.once('spawn', () => { child.unref(); resolve(); });
  });
}

module.exports = { isVoteUrl, candidates, findBrowser, openVote };
