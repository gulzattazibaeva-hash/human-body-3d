// Проверка сайта на движке Safari (WebKit) с экраном iPhone: нажимаем кнопки, как человек, и смотрим, что получилось.
// Каждый раздел проверяется отдельно: ошибка в одном не мешает проверить остальные. Итог — таблица в результатах запуска.
import * as playwright from 'playwright';
import { appendFileSync } from 'node:fs';

const SITE = process.env.SITE || 'https://gulzattazibaeva-hash.github.io/human-body-3d/';
const browser = await playwright[process.env.ENGINE || 'webkit'].launch();
const rows = [];
let page, errors = [], phone = '', shots = 0;

const sleep = (ms) => page.waitForTimeout(ms);
const ok = (yes, text) => { if (!yes) throw new Error(text); };
const shot = (name) => page.screenshot({ path: `w${String(++shots).padStart(2, '0')}-${name}.png` });
const until = (fn, arg, text, timeout = 30000) => page.waitForFunction(fn, arg, { timeout }).catch(() => { throw new Error(text); });
// всё ли помещается на экране: возвращает то, что вылезло за край или слишком мелкое для пальца
const outside = (root) => page.evaluate((q) => [...document.querySelectorAll(`${q}, ${q} button, ${q} input, ${q} h2, ${q} p`)].filter((e) => e.offsetWidth).map((e) => [e, e.getBoundingClientRect()])
  .filter(([, r]) => r.left < -1 || r.right > innerWidth + 1).map(([e]) => (e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 40)), root);
async function fits(root, vertical = true) {
  const bad = await outside(root);
  ok(!bad.length, `не помещается по ширине: ${bad.join('; ')}`);
  if (vertical) ok(await page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.top >= -1 && r.bottom <= innerHeight + 1; }, root), `${root} не помещается по высоте`);
}

async function open(device, hash = '', { hello = false, path = '' } = {}) {
  if (page) await page.context().close();
  phone = device;
  const context = await browser.newContext({ ...playwright.devices[device], locale: 'ru-RU', acceptDownloads: true });
  page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(SITE + path + hash);
  await page.waitForSelector('#loading.done', { state: 'attached', timeout: 180000 });
  await sleep(2000);
  if (!hash && !hello) { await page.evaluate(() => window.HB.start({ quiet: true })); await sleep(1500); }
}
async function check(name, fn) {
  errors = [];
  let bad = '';
  const t = Date.now();
  try { await fn(); } catch (e) { bad = String(e.message || e).split('\n').slice(0, 3).join(' '); await shot('ОШИБКА').catch(() => {}); }
  if (errors.length) bad += `${bad ? ' | ' : ''}ошибка на странице: ${[...new Set(errors)].join(' | ')}`;
  rows.push([phone, name, bad]);
  console.log(bad ? '✗' : '✓', phone, '·', name, `(${Math.round((Date.now() - t) / 1000)} с)`, bad && `— ${bad}`);
}
const tour = () => page.evaluate(() => ({ active: HB.tour.active, step: HB.tour.step, steps: HB.tour.trip && HB.tour.trip.steps.length, done: HB.tour.done, id: HB.tour.trip && HB.tour.trip.id }));

// ---------------- старые разделы ----------------
await check('Заставка, подсказка про установку и вход в атлас', async () => {
  await open('iPhone 15', '', { hello: true });
  await shot('intro');
  await page.tap('#getApp'); await sleep(700);
  await shot('guide'); await fits('.get-app');
  await page.tap('.get-app .intro-go');
  await page.tap('#introStart');
  await page.waitForSelector('.hello [data-close]'); await sleep(500);
  await shot('hello'); await fits('.hello');
  await page.tap('.hello [data-close]'); await sleep(1500);
  await shot('atlas');
});
await check('Кот Томми', async () => {
  await page.tap('[data-view=game]'); await sleep(3000);
  await page.tap('[data-tommy]'); await sleep(12000);
  await shot('tommy');
});

// ---------------- новые разделы: обычный и самый маленький iPhone ----------------
for (const device of ['iPhone 15', 'iPhone SE']) {
  const small = device === 'iPhone SE', tag = small ? '-se' : '';
  await check('Путешествия: кнопка и окно выбора', async () => {
    await open(device);
    await page.tap('#tripBtn');
    await page.waitForSelector('.trips[open]'); await sleep(500);
    ok(await page.locator('.trips [data-trip]').count() === 4, 'в окне не четыре путешествия');
    await shot('trips' + tag); await fits('.trips');
    await page.tap('.trips [data-trip=blood]');
    await until(() => HB.tour.active, null, 'путешествие не началось');
  });
  await check('Путешествия: камера летит, шаги сменяются сами, пауза работает', async () => {
    await sleep(2500);
    const cam = () => page.evaluate(() => HB.camera.position.toArray());
    const a = await cam(); await sleep(1500); const b = await cam();
    ok(Math.hypot(...a.map((v, i) => v - b[i])) > 0.0005, 'камера стоит на месте');
    await shot('tour' + tag);
    await until(() => HB.tour.step >= 1, null, 'второй шаг сам не включился за минуту', 60000);
    await page.tap('.tour [data-pause]');
    const bar = () => page.evaluate(() => document.querySelectorAll('.tour-bars b')[HB.tour.step].style.transform);
    await sleep(400); const p = await bar(); await sleep(1500);
    ok(p === await bar(), 'пауза не останавливает кино');
    ok(await page.getAttribute('.tour [data-pause]', 'aria-label') === 'Продолжить', 'кнопка паузы не поменялась');
    await page.tap('.tour [data-pause]');
  });
  for (const id of small ? ['blood'] : ['blood', 'breath', 'food', 'signal']) await check(`Путешествия: «${id}» до конца`, async () => {
    if ((await tour()).id !== id || !(await tour()).active) {
      if ((await tour()).active) await page.tap('.tour [data-exit]');
      await page.tap('#tripBtn'); await page.tap(`.trips [data-trip=${id}]`);
      await until((q) => HB.tour.active && HB.tour.trip.id === q, id, 'путешествие не началось');
    }
    for (let i = 0; i < 12 && !(await tour()).done; i++) { await fits('.tour-card'); await page.tap('.tour [data-next]'); await sleep(700); if (i === 2) await shot(`tour-${id}${tag}`); }
    ok((await tour()).done, 'кнопка «Вперёд» не доводит до конца');
    await shot(`tour-${id}-end${tag}`); await fits('.tour-card');
    await page.tap('.tour [data-exit]');
    ok(!(await tour()).active && await page.isVisible('#tripBtn'), 'кнопка ✕ не закрывает путешествие');
  });

  await check('Разобрать: кнопка, «По частям», подписи', async () => {
    await open(device);
    await page.tap('#apartBtn');
    await until(() => HB.apart.on && HB.apart.k > 0.99, null, 'тело не разобралось');
    await sleep(1200); await shot('apart-parts' + tag); await fits('.apart');
    const seen = await page.evaluate(() => [...document.querySelectorAll('.apart-names button')].filter((b) => b.style.visibility === 'visible').map((b) => b.textContent));
    ok(seen.length >= 15, `видно только подписей: ${seen.length}`);
    // подписи не должны налезать друг на друга
    const over = await page.evaluate(() => { const r = [...document.querySelectorAll('.apart-names button')].map((b) => [b.textContent, b.getBoundingClientRect()]), out = [];
      r.forEach(([n, a], i) => r.slice(i + 1).forEach(([m, b]) => { if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4) out.push(`${n} и ${m}`); })); return out; });
    ok(!over.length, `подписи налезают друг на друга: ${over.join('; ')}`);
  });
  await check('Разобрать: «По системам»', async () => {
    await page.tap('.apart [data-m=systems]');
    await until(() => HB.apart.mode === 'systems' && HB.apart.k > 0.99, null, 'режим не включился');
    await sleep(1200); await shot('apart-systems' + tag);
    const names = await page.evaluate(() => [...document.querySelectorAll('.apart-names span')].filter((b) => b.style.visibility === 'visible').length);
    ok(names === 6, `видно названий систем: ${names} из 6`);
  });
  await check('Разобрать: ползунок под пальцем', async () => {
    const b = await page.locator('.apart input').boundingBox();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); // середина ползунка
    await until(() => HB.apart.k < 0.8 && HB.apart.k > 0.2, null, 'ползунок не слушается пальца');
    await sleep(900); await shot('apart-half' + tag);
  });
  await check('Разобрать: нажать на орган и собрать обратно', async () => {
    await page.tap('.apart [data-m=parts]');
    await until(() => HB.apart.mode === 'parts' && HB.apart.k > 0.99, null, 'режим не включился');
    await sleep(1200);
    await page.locator('.apart-names button', { hasText: 'Сердце' }).tap();
    await until(() => HB.state.selected === 'heart', null, 'сердце не выбралось');
    await sleep(1200); await shot('apart-heart' + tag);
    await page.evaluate(() => HB.select(null)); await sleep(800);
    await page.tap('.apart [data-x]');
    await until(() => !HB.apart.on, null, 'тело не собралось');
    await sleep(1500); await shot('apart-closed' + tag);
  });

  await check('Моё тело в числах: окно и живой счёт', async () => {
    await open(device);
    await page.tap('#numBtn');
    await page.waitForSelector('.numbers[open]'); await sleep(500);
    await shot('numbers' + tag); await fits('.numbers');
    const all = () => page.$$eval('.numbers [data-k]', (l) => l.map((e) => +e.textContent.replace(/\D/g, '')));
    const a = await all(); await sleep(3000); const b = await all();
    ok(a.length === 6 && a.every((n) => n > 0), `числа: ${a}`);
    ok(b[0] > a[0], 'удары сердца не прибавляются');
    await page.fill('.num-age input', '10'); await sleep(400);
    ok((await all())[0] < a[0], 'после смены возраста числа не изменились');
    ok(await page.inputValue('.num-range') === '10', 'ползунок не встал на 10 лет');
  });
  await check('Моё тело в числах: картинка', async () => {
    // настоящий iPhone открывает «Поделиться»; запоминаем файл и заодно показываем его в результатах
    await page.evaluate(() => { const keep = (d) => { window.shared = d.files[0]; return Promise.resolve(); }; Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true }); Object.defineProperty(navigator, 'share', { value: keep, configurable: true }); });
    await page.tap('.numbers [data-pic]');
    await until(() => window.shared, null, 'картинка не получилась');
    const url = await page.evaluate(() => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(window.shared); }));
    const { writeFileSync } = await import('node:fs');
    writeFileSync(`w${String(++shots).padStart(2, '0')}-picture${tag}.png`, Buffer.from(url.split(',')[1], 'base64'));
  });
  await check('Моё тело в числах: показать тело в этом возрасте', async () => {
    await page.tap('.numbers [data-body]');
    await until(() => !document.querySelector('.numbers') && Math.round(HB.ager.age) === 10, null, 'возраст модели не стал 10 лет');
    await sleep(2500); await shot('numbers-body' + tag);
  });
}

// ---------------- ссылки и английская версия ----------------
for (const [hash, test] of [['#tour-food', () => HB.tour.active && HB.tour.trip.id === 'food'], ['#apart', () => HB.apart.on], ['#numbers', () => !!document.querySelector('.numbers[open]')]]) await check(`Ссылка ${hash}`, async () => {
  await open('iPhone 15', hash); await until(test, null, 'раздел по ссылке не открылся');
});
await check('Английская версия: новые разделы без русских слов', async () => {
  await open('iPhone 15', '#numbers', { path: 'en/' });
  await page.waitForSelector('.numbers[open]'); await sleep(500); await shot('en-numbers');
  const russian = async (q) => { const t = await page.innerText(q); ok(!/[а-яё]/i.test(t), `русский текст: ${(t.match(/[а-яё][^\n]*/i) || [])[0]}`); };
  await russian('.numbers'); await page.tap('.numbers [data-close]');
  await page.tap('#tripBtn'); await russian('.trips'); await page.tap('.trips [data-trip=blood]'); await sleep(1500); await russian('.tour'); await shot('en-tour'); await page.tap('.tour [data-exit]');
  await page.tap('#apartBtn'); await until(() => HB.apart.k > 0.99, null, 'тело не разобралось'); await russian('.apart'); await russian('.apart-names'); await shot('en-apart');
});

await browser.close();
const failed = rows.filter((r) => r[2]).length;
console.log(`\nИтог: ${rows.length - failed} из ${rows.length} проверок прошли`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## ${rows.length - failed} из ${rows.length} проверок прошли\n\n| | Телефон | Что проверяли | Ошибка |\n|---|---|---|---|\n${rows.map(([d, n, b]) => `| ${b ? '❌' : '✅'} | ${d} | ${n} | ${b.replace(/\|/g, '/')} |`).join('\n')}\n`);
process.exit(failed ? 1 : 0);
