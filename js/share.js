// =============================================================
//  share.js — ссылки на конкретное место сайта: …/#heart открывает
//  сердце, …/#tour-blood — путешествие, …/#numbers — тело в числах.
// =============================================================
const page = () => { const m = document.querySelector('meta[property="og:url"]'); return m ? m.content : 'https://gulzattazibaeva-hash.github.io/human-body-3d/'; };
export const linkTo = (id) => page() + (id ? '#' + id : '');

// на телефоне открывается обычное окно «Поделиться», на компьютере ссылка копируется
export const shareLink = async (id, name, toast) => {
  const url = linkTo(id);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: `${name} — Human Body Lab`, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast('Ссылка скопирована. Вставьте её в сообщение другу.'); } catch (e) { toast(`Ссылка: ${url}`); }
};
