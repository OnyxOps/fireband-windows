'use strict';
const assets = new Map([
  ['/assets/fonts/Inter.ttf', 'font/ttf'],
  ['/assets/fonts/SpaceGrotesk.ttf', 'font/ttf'],
  ['/src/ui/index.html', 'text/html; charset=utf-8'],
  ['/src/ui/style.css', 'text/css; charset=utf-8'],
  ['/src/ui/renderer.js', 'text/javascript; charset=utf-8'],
  ['/assets/branding/fireband-mark.png', 'image/png'],
  ['/assets/branding/fireband-wordmark.png', 'image/png'],
  ['/assets/branding/onyxops-logo.png', 'image/png']
]);
function resolveAsset(rawUrl, method = 'GET') {
  const url = new URL(rawUrl);
  if (method !== 'GET' || url.protocol !== 'palisade:' || url.hostname !== 'app' ||
      url.username || url.password || url.port || url.search || url.hash || !assets.has(url.pathname)) return null;
  return { relativePath: url.pathname.slice(1), mime: assets.get(url.pathname) };
}
module.exports = { resolveAsset };
