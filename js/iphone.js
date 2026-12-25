// Версия для iPhone и iPad: сайт ставится на экран «Домой», открывается на весь экран и работает без интернета.
// Файлы рядом с сайтом: app/ (иконки и описание приложения) и sw.js (память для работы без интернета).
export const onApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const asApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

const SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7l4-4 4 4M7.5 10.5H6A1.5 1.5 0 0 0 4.5 12v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1.5"/></svg>';
function guide() {
  if (document.querySelector('.get-app')) return;
  const d = document.createElement('dialog');
  d.className = 'dlg get-app'; d.setAttribute('aria-labelledby', 'getAppTitle');
  d.innerHTML = `<header><h2 id="getAppTitle">Установить на iPhone</h2><button class="x" data-close aria-label="Закрыть">✕</button></header>
    <ol><li>Откройте этот сайт в браузере Safari.</li>
    <li>Нажмите «Поделиться» ${SHARE}. Если кнопки не видно, сначала нажмите три точки внизу.</li>
    <li>Выберите «На экран „Домой“» и нажмите «Добавить».</li></ol>
    <p class="note">Появится иконка Human Body Lab. Откройте её один раз с интернетом и дождитесь надписи «Сохранено», потом она работает и без него.</p>
    <button class="intro-go" data-close>Понятно</button>`;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.showModal();
}

export function initIphone(toast) {
  const icon = document.querySelector('link[rel="apple-touch-icon"]');
  if (!icon || location.protocol === 'file:') return; // программа для Windows или файл с компьютера
  const root = new URL('..', icon.href).href, en = document.documentElement.lang === 'en';
  document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: `${root}app/${en ? 'en' : 'ru'}.webmanifest` }));
  const btn = document.querySelector('#getApp');
  if (btn && onApple && !asApp) { btn.hidden = false; btn.onclick = guide; }
  if (!asApp || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  sw.addEventListener('message', (e) => { if (e.data === 'new-version') say('Скачана новая версия. Она откроется при следующем запуске.'); });
  // пока модель собирается, надпись не видна: ждём
  const say = (msg) => (document.querySelector('#loading.done') ? toast(msg) : setTimeout(say, 700, msg));
  (async () => {
    await sw.register(root + 'sw.js'); await sw.ready;
    const cache = await caches.open('human-body-lab'), pages = [root, root + 'en/'];
    if (en) pages.reverse(); // сначала тот язык, что открыт
    for (const [i, url] of pages.entries()) if (!(await cache.match(url))) { await cache.add(url); if (!i) say('Сохранено. Теперь работает и без интернета.'); }
  })().catch(() => {}); // нет сети или нет sw.js рядом: приложение просто останется обычным сайтом
}
