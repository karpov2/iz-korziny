// Captures the README pictures from the running game and lays the phone screens out as a cover.
import { mkdir, mkdtemp, copyFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Browser, sleep } from '../.agents/skills/design-taste-frontend/scripts/lib/cdp.mjs';
import { startPreview } from './preview.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const images = join(root, 'docs', 'images');
await mkdir(images, { recursive: true });
const server = await startPreview();
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await Browser.launch();

async function phone() {
  const page = await browser.newPage({ width: 390, height: 844, dsf: 2, mobile: true, reducedMotion: true });
  await page.goto(base, { settleMs: 100 });
  await page.eval(() => localStorage.clear());
  return page;
}
const show = async (page, hash, settle = 900) => {
  await page.eval(hash => { location.hash = hash; scrollTo(0, 0); }, hash);
  await sleep(settle);
};

try {
  // The shelf, as a first visit sees it.
  const shelf = await phone();
  await shelf.goto(base, { settleMs: 1500 });
  await shelf.screenshot({ path: join(images, 'screen-shelf.jpg'), quality: 86 });

  // A step with its timer, reached by cooking the steps before it.
  const cook = await phone();
  await cook.goto(base, { settleMs: 300 });
  await cook.eval(() => document.querySelector('[data-action="box"][data-box="beef"]').click());
  await show(cook, '#/recipe/buckwheat-beef', 300);
  await cook.eval(() => document.querySelector('.dock [data-action="start"]').click());
  for (let n = 1; n <= 2; n += 1) {
    await sleep(300);
    await cook.eval(() => document.querySelector('[data-action="done-step"]').click());
  }
  await sleep(1400);
  await show(cook, '#/cook/buckwheat-beef/3', 1500);
  await cook.screenshot({ path: join(images, 'screen-step.jpg'), quality: 86 });

  // The finish with its medal, after the last steps.
  for (let n = 3; n <= 5; n += 1) {
    await cook.eval(() => document.querySelector('[data-action="done-step"]').click());
    await sleep(400);
  }
  await cook.send('Page.reload');
  await sleep(2600);
  await cook.eval(() => scrollTo(0, 0));
  await cook.screenshot({ path: join(images, 'screen-finish.jpg'), quality: 86 });

  // The shelf beside the basket on a laptop.
  const wide = await browser.newPage({ width: 1440, height: 900, dsf: 1, reducedMotion: true });
  await wide.goto(base, { settleMs: 100 });
  await wide.eval(() => localStorage.clear());
  await wide.goto(base, { settleMs: 1500 });
  await wide.screenshot({ path: join(images, 'desktop.jpg'), quality: 86 });

  // The cover: the name, one line, and the three phone screens on the paper of the game.
  const work = await mkdtemp(join(tmpdir(), 'x5-cover-'));
  for (const name of ['screen-shelf', 'screen-step', 'screen-finish']) await copyFile(join(images, `${name}.jpg`), join(work, `${name}.jpg`));
  const tokens = pathToFileURL(join(root, 'src', 'tokens.css')).href;
  await writeFile(join(work, 'cover.html'), `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Rubik:wght@500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${tokens}">
<style>
  html, body { margin: 0; }
  body { width: 1280px; height: 640px; overflow: hidden; position: relative; font-family: var(--font-body); color: var(--color-ink); background: var(--grain), var(--fibre), var(--color-paper); }
  .copy { position: absolute; left: 72px; top: 96px; width: 470px; }
  .name { margin: 0; font-family: var(--font-display); font-weight: 600; font-size: 84px; line-height: 0.95; letter-spacing: -0.02em; }
  .line { margin: 28px 0 0; font-size: 28px; line-height: 1.3; font-weight: 500; color: var(--color-ink-2); }
  .facts { margin: 36px 0 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 10px; }
  .facts li { padding: 8px 16px; border-radius: 999px; background: var(--color-accent); font-weight: 600; font-size: 20px; }
  .facts li + li { background: var(--color-card); box-shadow: inset 0 0 0 1.5px var(--color-rule); }
  .board { position: absolute; left: 600px; right: 40px; bottom: 40px; height: 34px; border-radius: 14px; background: var(--grain), linear-gradient(var(--color-kraft) 0 40%, var(--color-kraft-deep) 40% 100%); box-shadow: var(--shadow-board); }
  .screen { position: absolute; bottom: 62px; width: 236px; border-radius: 28px; overflow: hidden; box-shadow: 0 2px 0 1px var(--color-edge), 0 26px 40px -18px color-mix(in oklab, var(--color-ink) 55%, transparent); }
  .screen img { display: block; width: 100%; }
  .s1 { left: 616px; rotate: -5deg; bottom: 70px; }
  .s2 { left: 818px; bottom: 96px; z-index: 1; width: 252px; }
  .s3 { left: 1012px; rotate: 5deg; bottom: 70px; }
</style></head><body>
  <div class="copy">
    <h1 class="name">Из корзины</h1>
    <p class="line">Игра в готовку из продуктового набора фонда «Выручаем»</p>
    <ul class="facts"><li>8 блюд</li><li>Шаг за шагом</li><li>Очки и награды</li></ul>
  </div>
  <div class="board"></div>
  <div class="screen s1"><img src="screen-shelf.jpg" alt=""></div>
  <div class="screen s2"><img src="screen-step.jpg" alt=""></div>
  <div class="screen s3"><img src="screen-finish.jpg" alt=""></div>
</body></html>`);
  const cover = await browser.newPage({ width: 1280, height: 640, dsf: 2 });
  await cover.goto(pathToFileURL(join(work, 'cover.html')).href, { settleMs: 400 });
  await cover.eval(() => document.fonts.ready.then(() => true));
  await cover.screenshot({ path: join(images, 'cover.jpg'), quality: 88 });
  console.log(`Готово: ${images}`);
} finally {
  await browser.close();
  server.close();
}
