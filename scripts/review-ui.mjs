// Browser review of the game: one full dish at five widths, no sideways scroll, no page errors.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Browser, sleep } from '../.agents/skills/design-taste-frontend/scripts/lib/cdp.mjs';
import { guides } from '../src/cooking.mjs';
import { startPreview } from './preview.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const tests = spawnSync(process.execPath, ['--test'], { cwd: root, stdio: 'inherit' });
if (tests.status !== 0) process.exit(tests.status || 1);
const lint = spawnSync(process.execPath, ['.agents/skills/hallmark/scripts/sloplint.mjs', 'index.html', 'src', '--genre', 'playful', '--scope', 'app'], { cwd: root, encoding: 'utf8' });
process.stdout.write(lint.stdout);
if (!/sloplint: 0 FAIL, 0 WARN/.test(lint.stdout)) { console.error('Hallmark lint is not clean'); process.exit(1); }

const server = await startPreview();
const base = `http://127.0.0.1:${server.address().port}/`;
const output = await mkdtemp(join(tmpdir(), 'x5-ui-review-'));
console.log(`Скриншоты: ${output}`);

const dish = 'buckwheat-beef';
const steps = guides[dish];
const widths = [320, 390, 768, 1024, 1440];
let browser;

try {
  browser = await Browser.launch();
  for (const width of widths) {
    const page = await browser.newPage({ width, height: width <= 390 ? 844 : 900, mobile: width <= 390, reducedMotion: true });
    const wait = (ms = 150) => page.eval(ms => new Promise(resolve => setTimeout(resolve, ms)), ms);
    const go = async hash => { await page.eval(hash => { location.hash = hash; }, hash); await wait(); };
    const click = async selector => { await page.eval(selector => document.querySelector(selector).click(), selector); await wait(); };
    const text = selector => page.eval(selector => document.querySelector(selector)?.textContent.trim() ?? null, selector);
    const capture = async name => {
      assert.equal(await page.eval(() => document.documentElement.scrollWidth <= innerWidth), true, `${name}: sideways scroll at ${width}px`);
      await page.eval(() => scrollTo(0, 0));
      await page.screenshot({ path: join(output, `${name}-${width}.jpg`), quality: 85 });
    };

    await page.goto(base, { settleMs: 100 });
    await page.eval(() => localStorage.clear());
    await page.goto(base, { settleMs: 300 });

    // The shelf: headline, the fan of dishes, and a box that fills the basket.
    assert.match(await text('h1'), /Гречка, тушёнка, горошек/);
    assert.equal(await page.eval(() => document.querySelectorAll('.fan-card').length), 3);
    await capture('shelf');
    await click('[data-action="box"][data-box="beef"]');
    assert.equal(await page.eval(() => location.hash), '#/basket');
    await capture('basket');

    // Beside the shelf on wide screens the basket never covers a product.
    if (width >= 1024) {
      await go('#/');
      const overlap = await page.eval(() => {
        const cart = document.querySelector('.cart-col').getBoundingClientRect().left;
        return [...document.querySelectorAll('.shelf-row')].some(row => row.getBoundingClientRect().right > cart);
      });
      assert.equal(overlap, false, `shelf runs under the basket at ${width}px`);
    }

    // The recipe: nutrition and a coin for every step plus the dish.
    await go(`#/recipe/${dish}`);
    assert.match(await text('.nutri-kcal b'), /^\d+$/);
    assert.equal(await page.eval(() => document.querySelectorAll('.path .node').length), steps.length + 1);
    await capture('recipe');

    // Every step in order, then the finish with the honest score.
    await click('.dock [data-action="start"]');
    for (let n = 1; n <= steps.length; n += 1) {
      assert.equal(await page.eval(() => location.hash), `#/cook/${dish}/${n}`);
      assert.equal(await text('h1'), steps[n - 1].title);
      if (n === 1 || steps[n - 1].timerSeconds) await capture(`step-${n}`);
      await click('[data-action="done-step"]');
    }
    assert.equal(await page.eval(() => location.hash), `#/done/${dish}`);
    const points = steps.length * 10 + 50;
    assert.equal(await text('.sticker'), `+${points} очков`);
    assert.match(await text('.unlock-list'), /Первое блюдо/);
    await capture('finish');
    await page.send('Page.reload');
    await sleep(1200);
    assert.equal(await page.eval(() => JSON.parse(localStorage.getItem('iz-korziny-claude')).points), points, 'reloading the finish gave points again');

    // Back home the kitchen shows the run and the book stamps the dish.
    await go('#/');
    assert.equal(await page.eval(() => document.querySelector('.kitchen-stats b').textContent), String(points));
    assert.equal(await page.eval(() => document.querySelectorAll('.resume-item').length), 0);
    assert.match(await page.eval(dish => document.querySelector(`.book-item[data-id="${dish}"]`).textContent, dish), /готовили/);

    assert.deepEqual(page.consoleErrors, [], `page errors at ${width}px`);
    await page.close();
  }
} finally {
  await browser?.close();
  server.close();
}

console.log(`Интерфейс проверен на ширинах ${widths.join(', ')} px.`);
