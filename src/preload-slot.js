// Preload das lives do deck: com a economia ligada, o player já começa na menor qualidade (é a mesma escolha do menu
// de qualidade da Twitch e da Kick). Não mexe em mais nada da página.
const { ipcRenderer } = require('electron');

if (process.isMainFrame && /(^|\.)(twitch\.tv|kick\.com)$/.test(location.hostname)) {
  const eco = ipcRenderer.sendSync('slot:eco');
  try {
    if (location.hostname.endsWith('twitch.tv')) {
      if (eco) {
        localStorage.setItem('video-quality', '{"default":"160p30"}');
        localStorage.setItem('s-qs-ts', String(Date.now()));
      } else if ((localStorage.getItem('video-quality') || '').includes('160p30')) {
        localStorage.removeItem('video-quality');
      }
    } else if (eco) sessionStorage.setItem('stream_quality', '160');
    else if (sessionStorage.getItem('stream_quality') === '160') sessionStorage.removeItem('stream_quality');
  } catch { /* página sem armazenamento */ }
}
