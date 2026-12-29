// Preload das lives do deck: com a economia ligada, o player já começa na menor qualidade, ou em 720p na página inteira (é a mesma escolha do menu
// de qualidade da Twitch e da Kick). Não mexe em mais nada da página.
const { ipcRenderer } = require('electron');

if (process.isMainFrame && /(^|\.)(twitch\.tv|kick\.com)$/.test(location.hostname)) {
  const quality = ipcRenderer.sendSync('slot:quality');
  try {
    if (location.hostname.endsWith('twitch.tv')) {
      if (quality) {
        localStorage.setItem('video-quality', JSON.stringify({ default: quality === 160 ? '160p30' : `${quality}p60` }));
        localStorage.setItem('s-qs-ts', String(Date.now()));
      } else if ((localStorage.getItem('video-quality') || '').includes('160p30')) {
        localStorage.removeItem('video-quality');
      }
    } else if (quality) sessionStorage.setItem('stream_quality', String(quality));
    else if (sessionStorage.getItem('stream_quality') === '160') sessionStorage.removeItem('stream_quality');
  } catch { /* página sem armazenamento */ }
}
