import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Browser } from '../.agents/skills/design-taste-frontend/scripts/lib/cdp.mjs';
import { guides } from '../src/cooking.mjs';
import { startPreview } from './preview.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const skill = '.agents/skills/design-taste-frontend/scripts';
for (const args of [['--test'], [`${skill}/lint.mjs`, '--app', 'index.html', 'src']]) {
  const run = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (run.error) throw run.error;
  if (run.status !== 0) process.exit(run.status || 1);
}

const server = await startPreview();
const base = `http://127.0.0.1:${server.address().port}/`;
const output = await mkdtemp(join(tmpdir(), 'x5-ui-review-'));
const components = join(output, 'components');
await mkdir(components);
console.log(`Скриншоты: ${output}`);
let browser;

async function captureComponent(page, selector, name, padding = 8) {
  const clip = await page.eval(({ selector, padding }) => {
    const node = document.querySelector(selector);
    const bounds = node.getBoundingClientRect();
    if (bounds.top < padding || bounds.bottom > innerHeight - padding) node.scrollIntoView({ block: 'center', behavior: 'instant' });
    const { left, top, right, bottom } = node.getBoundingClientRect();
    const x = Math.max(0, Math.floor(left + scrollX - padding));
    const y = Math.max(0, Math.floor(top + scrollY - padding));
    return {
      x, y,
      width: Math.min(document.documentElement.scrollWidth, Math.ceil(right + scrollX + padding)) - x,
      height: Math.min(document.documentElement.scrollHeight, Math.ceil(bottom + scrollY + padding)) - y,
    };
  }, { selector, padding });
  assert.ok(clip.width > 0 && clip.height > 0, `${name}: no visible content to capture`);
  await page.screenshot({ path: join(components, `${name}.png`), format: 'png', clip });
}

async function checkBannerControls(page) {
  const sizes = await page.eval(() => [...document.querySelectorAll('.banner-controls button')].map(button => {
    const hit = button.getBoundingClientRect();
    const shapes = [...button.querySelectorAll('path')].filter(path => path.getBoundingClientRect().height > 0);
    const ink = shapes[0]?.getBoundingClientRect();
    return {
      id: button.id, width: hit.width, height: hit.height, visibleShapes: shapes.length,
      offsetX: ink && (ink.left + ink.right - hit.left - hit.right) / 2,
      offsetY: ink && (ink.top + ink.bottom - hit.top - hit.bottom) / 2,
    };
  }));
  for (const size of sizes) {
    assert.equal(size.visibleShapes, 1, size.id + ' displays one icon');
    assert.ok(size.width >= 44 && size.height >= 44, size.id + ' has a full touch target');
    assert.ok(Math.abs(size.offsetX) <= 1 && Math.abs(size.offsetY) <= 1, size.id + ' icon is centered');
  }
}

async function checkRecipeBadges(page, selector) {
  const valid = await page.eval(selector => {
    const cards = [...document.querySelectorAll(selector)];
    return cards.length > 0 && cards.every(card => {
      const photo = card.querySelector('.dish-photo').getBoundingClientRect();
      const badges = [...card.querySelectorAll('.recipe-meta > span')];
      return badges.length === 2 && badges.every(badge => {
        const rect = badge.getBoundingClientRect();
        return rect.width > 0 && rect.left >= photo.left && rect.right <= photo.right
          && rect.top >= photo.top && rect.bottom <= photo.bottom
          && getComputedStyle(badge).backgroundColor === 'rgb(255, 255, 255)'
          && !badge.closest('[aria-hidden="true"]');
      });
    });
  }, selector);
  assert.ok(valid, 'Both recipe badges are readable inside the photograph');
}

try {
  browser = await Browser.launch();
  for (const width of [320, 390, 768, 1440]) {
    const page = await browser.newPage({ width, height: width <= 390 ? 844 : 900, mobile: width <= 390, reducedMotion: true });
    const click = selector => page.eval(selector => document.querySelector(selector).click(), selector);
    const get = selector => page.eval(selector => document.querySelector(selector)?.textContent, selector);
    const setBeefQuantity = value => page.eval(value => {
      const field = document.querySelector('[data-item="beef"] [data-quantity]');
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
    const amountTrigger = '[data-item="beef"] [data-amount-toggle]';
    const amountControls = '[data-item="beef"] .amount-controls';
    const isAmountOpen = () => page.eval(selector => document.querySelector(selector).getAttribute('aria-expanded') === 'true', amountTrigger);
    const current = () => page.eval(() => document.querySelector('[data-panel]:not([hidden])').dataset.panel);
    const capture = async name => {
      assert.equal(await page.eval(() => document.documentElement.scrollWidth <= innerWidth), true, `${name}: horizontal overflow`);
      await page.screenshot({ path: join(output, `${name}.jpg`), quality: 88 });
    };
    try {
      assert.equal(await page.goto(new URL('?mode=list', base), { settleMs: 120, timeoutMs: 6000 }), 'load');
      await page.eval(() => document.fonts.ready.then(() => true));
      const heroLoaded = await page.eval(() => document.querySelector('.hero img').naturalWidth > 0);
      assert.equal(heroLoaded, true, 'hero did not load');
      await capture(`list-home-${width}`);
      if (width === 390 || width === 1440) {
        const companionHeight = await page.eval(async () => {
          const image = document.querySelector('.companion [data-pose-art="standing"]');
          await image.decode();
          return image.getBoundingClientRect().height;
        });
        assert.ok(companionHeight >= (width === 390 ? 80 : 100), `Home companion is too small at ${width}px`);
        await captureComponent(page, '.companion', `companion-home-${width}`);
      }
      await page.eval(async () => {
        document.querySelector('#products').scrollIntoView();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      assert.equal(await get('#pantry-submit-label'), 'Показать 4 блюда');
      assert.equal(await page.eval(selector => document.querySelector(selector).hidden, amountControls), true);
      const productLayout = await page.eval(() => {
        const triggers = [...document.querySelectorAll('[data-amount-toggle]')];
        const sizes = new Set(triggers.map(trigger => {
          const { width, height } = trigger.getBoundingClientRect();
          return `${width}×${height}`;
        }));
        const photos = [...document.querySelectorAll('.product-label .product-photo')];
        return {
          quantitySizes: sizes.size,
          quantitiesFit: triggers.every(trigger => trigger.scrollWidth <= trigger.clientWidth),
          smallestPhoto: Math.min(...photos.map(photo => photo.getBoundingClientRect().width)),
        };
      });
      assert.equal(productLayout.quantitySizes, 1, 'Quantity controls share one size');
      assert.equal(productLayout.quantitiesFit, true, 'Quantity labels fit their controls');
      assert.ok(productLayout.smallestPhoto >= (width <= 360 ? 40 : width <= 680 ? 44 : 54), 'Product photos are large enough to distinguish');
      if (width <= 390) {
        assert.equal(await page.eval(() => {
          const { top, bottom } = document.querySelector('#pantry-submit').getBoundingClientRect();
          return top >= 0 && bottom <= innerHeight;
        }), true, 'Recipe count and action visible at the start of pantry selection');
      }
      await capture(`products-${width}`);
      if (width === 390 || width === 1440) {
        await captureComponent(page, '[data-item="beef"]', `product-${width}`);
        await captureComponent(page, '.pantry-actions', `pantry-action-${width}`);
      }

      if (width === 390) {
        const press = async (key, windowsVirtualKeyCode) => {
          const down = key === 'Enter' ? { type: 'keyDown', text: '\r' } : { type: 'rawKeyDown' };
          await page.send('Input.dispatchKeyEvent', { ...down, key, code: key, windowsVirtualKeyCode });
          await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode });
        };
        await page.eval(selector => document.querySelector(selector).focus(), amountTrigger);
        await press('Enter', 13);
        assert.equal(await isAmountOpen(), true);
        await press('Tab', 9);
        assert.equal(await page.eval(() => document.activeElement.matches('[data-item="beef"] [data-delta="-1"]')), true);
        await press('Escape', 27);
        assert.equal(await isAmountOpen(), false);
        assert.equal(await page.eval(selector => document.activeElement.matches(selector + ':focus-visible'), amountTrigger), true);
      }

      await click(amountTrigger);
      assert.equal(await isAmountOpen(), true);
      if (width === 390 || width === 1440) {
        await captureComponent(page, '[data-item="beef"]', `quantity-${width}`);
      }
      await click('[data-item="beef"] [data-delta="-1"]');
      assert.equal(await page.eval(() => document.querySelector('[data-item="beef"] [data-quantity]').valueAsNumber), 300);
      assert.equal(await get(amountTrigger), '300 г');
      await setBeefQuantity(80);
      assert.equal(await get('#pantry-submit-label'), 'Показать 2 блюда');
      await setBeefQuantity(300);
      assert.equal(await get('#pantry-submit-label'), 'Показать 4 блюда');
      await click('[data-panel="home"] [data-view="results"]');
      assert.equal(await current(), 'results');
      assert.match(await get('#recipe-list'), /Всё есть/);
      await capture(`results-${width}`);
      await click('#recipe-list [data-recipe="buckwheat-beef"]');
      assert.equal(await current(), 'recipe');
      assert.match(await get('#recipe-detail'), /200 г/);
      await capture(`recipe-${width}`);
      await click('[data-action="start-cooking"]');
      const total = await page.eval(() => document.querySelectorAll('.cook-step').length);
      assert.ok(total >= 4);
      assert.equal(await current(), 'cook');
      assert.match(await get('.measure'), /150 г/);
      await capture(`cook-${width}`);
      if (width === 390 || width === 1440) {
        await captureComponent(page, '.cook-steps', `steps-first-${width}`);
        await captureComponent(page, '.cook-context', `companion-cook-context-${width}`, 24);
      }
      await click('[data-action="next-step"]');
      assert.match(await get('.measure'), /300–350 мл/);
      await click('[data-action="previous-step"]');
      assert.match(await get('.measure'), /150 г/);
      for (let index = 0; index < total; index++) {
        const illustration = await page.eval(() => {
          const tile = document.querySelector('.step-photo');
          return Boolean(tile?.dataset.illustration && getComputedStyle(tile).backgroundImage.includes('.webp'));
        });
        assert.equal(illustration, true, `step ${index + 1}: illustration missing`);
        if (index === 2 && (width === 390 || width === 1440)) {
          await capture(`cook-timer-${width}`);
          await captureComponent(page, '.cook-steps', `steps-middle-${width}`);
          await captureComponent(page, '.cook-timer', `timer-idle-${width}`);
          await captureComponent(page, '.cook-actions', `cook-navigation-${width}`);
        }
        await click('[data-action="next-step"]');
      }
      assert.match(await get('#cook-heading'), /Блюдо готово/);
      if (width === 390 || width === 1440) await captureComponent(page, '.cook-steps', `steps-complete-${width}`);
      await click('[data-panel="cook"] [data-view="results"]');
      await click('[data-panel="results"] [data-view="home"]');
      assert.equal(await page.eval(() => document.querySelector('[data-item="beef"] [data-quantity]').valueAsNumber), 300);
      await click('[data-item="beef"] .product-label');
      assert.equal(await get('#pantry-submit-label'), 'Показать 2 блюда');
      await click(amountTrigger);
      await click('[data-item="beef"] [data-delta="-1"]');
      assert.equal(await page.eval(() => document.querySelector('[data-item="beef"] [data-present]').checked), false);
      await click('[data-box="fish"]');
      assert.equal(await get('#pantry-submit-label'), 'Показать 4 блюда');
      await click('[data-box="custom"]');
      await click(amountTrigger);
      await setBeefQuantity(80);
      assert.equal(await get('#pantry-submit-label'), 'Посмотреть, чего не хватает');
      if (width === 390 || width === 1440) await captureComponent(page, '.pantry-actions', `pantry-no-recipes-${width}`);
      await click('[data-panel="home"] [data-view="results"]');
      assert.equal(await page.eval(() => document.querySelector('#empty-state').hidden), false);
      await click('[data-filter="all"]');
      assert.match(await get('#recipe-list [data-recipe="buckwheat-beef"] .recipe-missing'), /20 г тушёной говядины/);
      if (width === 390 || width === 1440) await captureComponent(page, '#recipe-list [data-recipe="buckwheat-beef"]', `recipe-shortage-${width}`);
      assert.deepEqual(page.consoleErrors, []);
    } finally {
      await page.close();
    }
  }
  for (const width of [320, 390]) {
    const page = await browser.newPage({ width, height: 568, mobile: true, reducedMotion: true });
    try {
      await page.goto(new URL('?mode=list#products', base), { settleMs: 120, timeoutMs: 6000 });
      await page.eval(() => document.fonts.ready.then(() => true));
      const target = await page.eval(() => {
        const trigger = document.querySelector('[data-item="milk"] [data-amount-toggle]');
        const bar = document.querySelector('.pantry-actions');
        const offset = trigger.getBoundingClientRect().bottom - bar.getBoundingClientRect().top + 4;
        window.scrollBy({ top: offset, behavior: 'instant' });
        const { x, y, width, height, bottom } = trigger.getBoundingClientRect();
        return { x: x + width / 2, y: y + height / 2, bottom, barTop: bar.getBoundingClientRect().top };
      });
      assert.ok(target.bottom <= target.barTop && target.barTop - target.bottom < 10, 'Milk quantity is fully visible just above the sticky action');
      for (const type of ['mousePressed', 'mouseReleased']) {
        await page.send('Input.dispatchMouseEvent', { type, x: target.x, y: target.y, button: 'left', clickCount: 1 });
      }
      const controlsVisible = await page.eval(() => {
        const editor = document.querySelector('[data-item="milk"] .amount-controls');
        const action = document.querySelector('.pantry-actions').getBoundingClientRect();
        return !editor.hidden && action.bottom <= innerHeight && [...editor.querySelectorAll('button, input')].every(control => {
          const rect = control.getBoundingClientRect();
          const target = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return rect.top >= 0 && rect.bottom < action.top && control.contains(target);
        });
      });
      assert.equal(controlsVisible, true, 'Opening the editor makes all quantity controls visible above the sticky action');
      await page.screenshot({ path: join(output, `products-editor-${width}x568.jpg`), quality: 88 });
    } finally {
      await page.close();
    }
  }
  for (const width of [320, 390, 768, 1024, 1440]) {
    const page = await browser.newPage({ width, height: width <= 390 ? 844 : 900, mobile: width <= 390, reducedMotion: true });
    const click = selector => page.eval(selector => document.querySelector(selector).click(), selector);
    const count = () => page.eval(() => document.querySelector('.catalog-basket-count').textContent);
    const beef = '[data-item="beef"]';
    const quantity = '[data-basket-quantity="beef"]';
    const beefControls = '.basket-ingredient:has(' + quantity + ')';
    const subtractBeef = beefControls + ' [data-basket-delta="-1"]';
    const addBeef = beefControls + ' [data-basket-delta="1"]';
    const setBeefQuantity = value => page.eval(({ quantity, value }) => {
      const field = document.querySelector(quantity);
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }, { quantity, value });
    const capture = async name => {
      assert.equal(await page.eval(() => document.documentElement.scrollWidth <= innerWidth), true, `${name}: horizontal overflow`);
      await page.screenshot({ path: join(output, `${name}-${width}.jpg`), quality: 88 });
    };
    const closeUps = width === 390 || width === 1440;
    try {
      await page.goto(base, { settleMs: 120, timeoutMs: 6000 });
      await page.eval(() => document.fonts.ready.then(() => true));
      assert.equal(await page.eval(() => document.querySelectorAll('.catalog-tile').length), 10, 'The root URL opens the photo catalogue');
      assert.equal(await page.eval(() => {
        const submit = document.querySelector('#pantry-submit');
        return submit.disabled && getComputedStyle(submit).visibility === 'hidden';
      }), true);
      await capture('site-home');
      await checkRecipeBadges(page, '#featured-recipes .recipe-card');
      if (closeUps) {
        await captureComponent(page, '.hero .primary', `site-primary-${width}`);
        await captureComponent(page, '.featured', `site-featured-${width}`);
        await captureComponent(page, '#featured-recipes .recipe-card', `recipe-photo-badges-${width}`);
      }
      await page.eval(async () => {
        document.querySelector('.hero .primary').click();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      assert.equal(await page.eval(() => location.hash), '#products');
      assert.ok(await page.eval(() => {
        const bounds = document.querySelector('#products-heading').getBoundingClientRect();
        return bounds.top >= document.querySelector('.masthead').getBoundingClientRect().bottom && bounds.bottom < innerHeight;
      }), 'The hero action brings the catalogue heading into view');
      await page.goto(new URL('?mode=shelves#products', base), { settleMs: 120, timeoutMs: 6000 });
      await page.eval(() => document.fonts.ready.then(() => true));
      assert.equal(await count(), '0');
      assert.equal(await page.eval(() => document.querySelectorAll('.catalog-tile:not([hidden])').length), 10);
      assert.equal(await page.eval(() => document.querySelectorAll('#product-grid input').length), 0);
      assert.ok(await page.eval(() => Math.min(...[...document.querySelectorAll('.catalog-tile')].map(tile =>
        tile.querySelector('.catalog-name').getBoundingClientRect().top
        - tile.querySelector('.product-photo').getBoundingClientRect().bottom))) >= 5, 'The product photos end above their names');
      const productHeadingVisible = () => page.eval(() => document.querySelector('#products-heading').getBoundingClientRect().top
        >= document.querySelector('.masthead').getBoundingClientRect().bottom);
      assert.equal(await productHeadingVisible(), true, 'A deep link leaves the heading clear of the sticky masthead');
      assert.ok(await page.eval(() => {
        const header = document.querySelector('.masthead').getBoundingClientRect();
        const catalog = document.querySelector('#products').getBoundingClientRect();
        return Math.abs(header.bottom - catalog.top);
      }) < 2, 'Deep link aligns the catalogue with the sticky header');
      await capture('catalog-empty');
      if (closeUps) {
        await captureComponent(page, '#shelf-categories', `catalog-categories-${width}`);
        await captureComponent(page, beef, `catalog-unselected-${width}`);
      }

      await page.eval(() => window.scrollTo(0, document.documentElement.scrollHeight));
      assert.equal(await page.eval(() => {
        const basket = document.querySelector('#catalog-basket');
        const { x, y, width, height } = basket.getBoundingClientRect();
        return y >= 0 && y < 20 && basket.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      }), true, 'The sticky basket stays visible and clickable during scrolling');
      await click('#catalog-basket');
      assert.equal(await page.eval(() => document.activeElement.id), 'products-heading');
      assert.equal(await productHeadingVisible(), true);

      await click('[data-item="buckwheat"]');
      await click('#catalog-basket');
      assert.equal(await page.eval(() => document.querySelector('[data-basket-quantity="buckwheat"]').value), '800');
      assert.match(await page.eval(() => document.querySelector('#recipe-list .recipe-status').textContent), /100 г тушёной говядины/);
      const headingLayout = await page.eval(() => {
        const heading = document.querySelector('#results-heading').getBoundingClientRect();
        const count = document.querySelector('#result-count').getBoundingClientRect();
        return count.left >= heading.right && count.top < heading.bottom && count.bottom > heading.top;
      });
      assert.ok(headingLayout, 'The recipe count sits on the same row, to the right of the title');
      await capture('basket-one-product');
      if (width === 390) {
        await page.eval(() => {
          const field = document.querySelector('[data-basket-quantity="buckwheat"]');
          field.value = 0;
          field.dispatchEvent(new Event('input', { bubbles: true }));
        });
        assert.equal(await count(), '0');
        assert.equal(await page.eval(() => document.querySelector('#recipe-list').childElementCount), 0);
        await click('[data-filter="all"]');
        assert.equal(await page.eval(() => document.querySelector('#recipe-list').childElementCount), 6);
        await page.goto(new URL('?box=custom&view=results', base), { settleMs: 120 });
        await capture('basket-empty-results');
        await click('#basket-table [data-view="home"]');
        assert.equal(await page.eval(() => document.activeElement.id), 'products-heading');
        await click('[data-item="buckwheat"]');
        await click('#catalog-basket');
      }
      await click('[data-panel="results"] .back');
      await click('[data-shelf-filter="cans"]');
      assert.equal(await page.eval(() => document.querySelectorAll('.catalog-tile:not([hidden])').length), 4);
      if (width === 390) {
        await page.eval(selector => document.querySelector(selector).focus(), beef);
        for (const type of ['rawKeyDown', 'keyUp']) {
          await page.send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
        }
        assert.equal(await page.eval(selector => document.activeElement.matches(selector + ':focus-visible'), beef), true);
        await captureComponent(page, beef, `catalog-keyboard-${width}`);
      } else {
        await click(beef);
      }
      assert.equal(await count(), '2');
      assert.equal(await page.eval(selector => document.querySelector(selector).getAttribute('aria-pressed'), beef), 'true');
      if (closeUps) await captureComponent(page, beef, `catalog-selected-${width}`);
      await click('[data-shelf-filter="all"]');
      await page.eval(() => document.querySelector('#products').scrollIntoView({ behavior: 'instant' }));
      await capture('catalog-selection');
      assert.equal(await page.eval(() => document.querySelector('#pantry-submit-label').textContent), 'Показать 1 блюдо');
      if (closeUps) await captureComponent(page, '#pantry-submit', `site-catalog-next-${width}`);
      await click('#pantry-submit');
      assert.equal(await page.eval(() => document.querySelector('#recipe-list .recipe-ready').closest('button').dataset.recipe), 'buckwheat-beef');
      assert.equal(await page.eval(() => document.querySelectorAll('#basket-table input').length), 2);
      assert.ok(await page.eval(() => [...document.querySelectorAll('.basket-step')].every(button => {
        const box = button.getBoundingClientRect();
        return box.width >= 44 && box.height >= 44 && button.getAttribute('aria-label');
      })), 'Every basket adjustment is named and has a full touch target');
      await checkRecipeBadges(page, '#recipe-list .recipe-card');
      if (closeUps) await captureComponent(page, '#recipe-list .recipe-card', `result-photo-badges-${width}`);
      await capture('catalog-results');
      if (closeUps) await captureComponent(page, '#basket-table', `catalog-basket-${width}`);

      assert.equal(await page.eval(selector => document.querySelector(selector).value, quantity), '325');
      await click(subtractBeef);
      assert.equal(await page.eval(selector => document.querySelector(selector).value, quantity), '300');
      await click(addBeef);
      await setBeefQuantity(175);
      assert.equal(await page.eval(() => document.querySelector('.recipe-ready').textContent), 'Хватит на 1 порцию');
      await page.eval(selector => document.querySelector(selector).focus(), addBeef);
      for (const type of ['rawKeyDown', 'keyUp']) {
        await page.send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
      }
      assert.equal(await page.eval(() => document.querySelector('#result-count').textContent), '1 блюдо без докупки');
      assert.ok(await page.eval(selector => document.activeElement.matches(selector + ':focus-visible'), addBeef));
      if (closeUps) await captureComponent(page, beefControls, `basket-stepper-focus-${width}`);
      await setBeefQuantity(80);
      assert.match(await page.eval(() => document.querySelector('.recipe-missing').textContent), /20 г тушёной говядины/);
      if (closeUps) await captureComponent(page, '#basket-table', `catalog-basket-edit-${width}`);
      await capture('catalog-results-shortage');
      await click('#recipe-list [data-recipe="buckwheat-beef"]');
      assert.match(await page.eval(() => document.querySelector('.ingredient-shortage').closest('li').textContent), /Тушёная говядинаНе хватает 20 г/);
      assert.match(await page.eval(() => document.querySelector('[data-action="start-cooking"]').textContent), /Посмотреть шаги/);
      if (closeUps) await captureComponent(page, '.recipe-prep', `ingredients-shortage-${width}`);
      await click('[data-action="recipe-back"]');
      await setBeefQuantity(5);
      await page.eval(selector => document.querySelector(selector).focus(), subtractBeef);
      await click(subtractBeef);
      assert.ok(await page.eval(selector => document.querySelector(selector).disabled, subtractBeef));
      assert.ok(await page.eval(selector => document.activeElement.matches(selector), addBeef),
        'Reaching zero keeps focus on a button so touch users can undo without opening a keyboard');
      assert.equal(await count(), '1');
      await click(addBeef);
      assert.equal(await page.eval(selector => document.querySelector(selector).value, quantity), '25');
      await setBeefQuantity(325);
      assert.equal(await count(), '2');
      await setBeefQuantity(-1);
      assert.equal(await count(), '2');
      await page.eval(selector => { const field = document.querySelector(selector); field.focus(); field.blur(); }, quantity);
      assert.equal(await page.eval(selector => document.querySelector(selector).value, quantity), '325');

      await click('#recipe-list [data-recipe="buckwheat-beef"]');
      await capture('site-recipe');
      await checkRecipeBadges(page, '#recipe-detail .detail-photo');
      assert.ok(await page.eval(() => {
        const action = document.querySelector('[data-action="start-cooking"]').getBoundingClientRect();
        return action.height >= 44 && action.bottom <= innerHeight;
      }), 'The recipe action is available on the first screen');
      if (closeUps) await captureComponent(page, '.recipe-prep', `recipe-ingredients-${width}`);
      if (closeUps) await captureComponent(page, '[data-action="start-cooking"]', `site-start-cooking-${width}`);
      await click('[data-action="start-cooking"]');
      assert.deepEqual(await page.eval(() => Array.from(document.querySelectorAll('.cook-table [data-table-food]'), item => item.dataset.tableFood)), ['buckwheat']);
      await capture('shelf-cook');
      const navPosition = () => page.eval(() => Math.round(document.querySelector('[data-action="next-step"]').getBoundingClientRect().bottom));
      const firstNavBottom = await navPosition();
      if (closeUps) {
        await page.eval(() => { const opener = document.querySelector('.cook-figure'); opener.focus(); opener.click(); });
        assert.ok(await page.eval(() => {
          const photo = document.querySelector('#enlarged-step .step-photo');
          const original = document.querySelector('.cook-figure .step-photo');
          return photo.dataset.illustration === original.dataset.illustration && photo.getBoundingClientRect().width > original.getBoundingClientRect().width
            && document.activeElement.matches('#step-photo-dialog button');
        }), 'Zoom shows a larger version of the same step');
        await captureComponent(page, '#step-photo-dialog', `step-photo-enlarged-${width}`);
        await click('#photo-scale');
        assert.ok(await page.eval(() => {
          const frame = document.querySelector('#enlarged-step');
          return frame.scrollWidth >= frame.clientWidth * 1.95 && frame.scrollHeight >= frame.clientHeight * 1.95
            && frame.scrollLeft > 0 && frame.scrollTop > 0 && frame.tabIndex === 0;
        }), 'Double scale opens the middle of a pannable square photo');
        await click('#photo-scale');
        assert.ok(await page.eval(() => {
          const frame = document.querySelector('#enlarged-step');
          return frame.scrollWidth === frame.clientWidth && frame.scrollHeight <= frame.clientHeight + 1;
        }));
        for (const type of ['rawKeyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        assert.ok(await page.eval(() => !document.querySelector('#step-photo-dialog').open && document.activeElement.matches('.cook-figure')));
      }
      for (let step = 1; step < 4; step++) await click('[data-action="next-step"]');
      if (width <= 390) assert.equal(await navPosition(), firstNavBottom, 'Cooking navigation remains in thumb reach');
      assert.deepEqual(await page.eval(() => Array.from(document.querySelectorAll('.cook-table [data-table-food]'), item => item.dataset.tableFood)), ['beef']);
      if (closeUps) await captureComponent(page, '.cook-table', `shelf-cook-table-${width}`);
      await click('.cook-step[data-step="1"]');
      await page.goto(await page.eval(() => location.href), { settleMs: 100 });
      const visitedStep = '.cook-steps [data-stage="visited"] button';
      assert.ok(await page.eval(selector => {
        const button = document.querySelector(selector);
        return !button.disabled && button.dataset.step === '4' && button.getAttribute('aria-label').includes('можно вернуться')
          && getComputedStyle(button.querySelector('.step-label')).textDecorationLine.includes('underline');
      }, visitedStep), 'The furthest visited step is visibly actionable when reviewing an earlier step');
      if (closeUps) await captureComponent(page, '.cook-steps', `steps-returnable-${width}`);
      await click(visitedStep);
      await click('[data-action="recipe-overview"]');
      await page.goto(await page.eval(() => location.href), { settleMs: 100 });
      assert.match(await page.eval(() => document.querySelector('[data-action="start-cooking"]').textContent), /Продолжить/);
      await click('[data-action="start-cooking"]');
      assert.equal(await page.eval(() => document.querySelector('[aria-current="step"]').dataset.step), '4');
      await click('[data-action="next-step"]');
      await click('[data-action="next-step"]');
      await checkRecipeBadges(page, '.cook-finish .finish-photo');
      await capture('kitchen-finish');
      if (closeUps) await captureComponent(page, '.cook-finish', `finish-card-${width}`);
      if (closeUps) {
        await page.eval(() => { const opener = document.querySelector('#about-button'); opener.focus(); opener.click(); });
        assert.ok(await page.eval(() => document.activeElement.matches('#about-dialog button')));
        await captureComponent(page, '#about-dialog', `project-dialog-${width}`);
        for (const type of ['rawKeyDown', 'keyUp']) {
          await page.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        }
        assert.ok(await page.eval(() => !document.querySelector('#about-dialog').open && document.activeElement.id === 'about-button'));
      }
      await click('[data-action="recipe-overview"]');
      await click('[data-action="recipe-back"]');
      await click('[data-panel="results"] .back');
      assert.equal(await count(), '2');
      assert.equal(await page.eval(selector => document.querySelector(selector).getAttribute('aria-pressed'), beef), 'true');
      await click(beef);
      assert.equal(await count(), '1');
      await click('[data-box="beef"]');
      assert.equal(await count(), '7');
      await capture('catalog-preset');
      await click('#catalog-basket');
      assert.equal(await page.eval(() => document.querySelectorAll('#recipe-list .recipe-ready').length), 4);
      assert.equal(await page.eval(() => document.querySelector('[data-basket-food="oil"]').textContent), 'Подсолнечное масло');
      assert.equal(await page.eval(() => document.querySelector('[data-basket-quantity="milk"]').value), '1000');
      await click('.basket-ingredient:has([data-basket-quantity="milk"]) [data-basket-delta="1"]');
      assert.equal(await page.eval(() => document.querySelector('[data-basket-quantity="milk"]').value), '1050');
      await page.goto(new URL('?box=beef&view=results', base), { settleMs: 120 });
      assert.equal(await page.eval(() => document.querySelector('[data-basket-quantity="milk"]').value), '1050');
      await capture('catalog-results-preset');
      if (closeUps) await captureComponent(page, '#basket-table', `basket-full-${width}`);
      if (width < 900) {
        await click('.basket-jump');
        assert.ok(await page.eval(() => {
          const heading = document.activeElement;
          const box = heading.getBoundingClientRect();
          return heading.id === 'matches-heading' && box.top >= document.querySelector('.masthead').getBoundingClientRect().bottom && box.bottom < innerHeight;
        }), 'Jumping over a long basket reveals and focuses the recipes');
      }
      await click('[data-panel="results"] .back');
      await click('[data-box="fish"]');
      assert.equal(await page.eval(() => document.querySelector('[data-item="salmon"]').getAttribute('aria-pressed')), 'true');
      await click('[data-box="custom"]');
      assert.equal(await count(), '1', 'Each preset keeps its own selection');
      assert.deepEqual(page.consoleErrors, []);
    } finally {
      await page.close();
    }
  }

  for (const width of [320, 390, 1440]) {
    const height = width === 320 ? 568 : width === 390 ? 844 : 900;
    const page = await browser.newPage({ width, height, mobile: width < 500, reducedMotion: true });
    const click = selector => page.eval(selector => document.querySelector(selector).click(), selector);
    const read = selector => page.eval(selector => document.querySelector(selector).textContent, selector);
    try {
      await page.goto(new URL('?box=fish', base), { settleMs: 120 });
      await page.eval(() => document.fonts.ready.then(() => true));
      assert.match(await read('.hero h1'), /набор с горбушей/);
      assert.equal(await read('#hero-caption strong'), 'Макароны с горбушей');
      assert.equal(await read('#box-recipes'), 'Показать 4 блюда →');
      assert.ok(await page.eval(() => {
        const pet = document.querySelector('.companion').getBoundingClientRect();
        const text = document.querySelector('.hero-copy p').getBoundingClientRect();
        return pet.top >= text.bottom || pet.bottom <= text.top || pet.left >= text.right || pet.right <= text.left;
      }), 'The mascot leaves the fish box introduction readable');
      await page.screenshot({ path: join(output, `fish-box-entry-${width}.jpg`) });
      assert.equal(await read('#banner-position'), '1 / 4');
      assert.equal(await page.eval(() => document.getElementById('banner-play').dataset.playing), 'false',
        'Reduced motion starts with manual navigation');
      await checkBannerControls(page);
      if (width === 1440) {
        const initial = await page.eval(() => {
          const caption = document.querySelector('#hero-caption strong');
          const box = caption.getBoundingClientRect();
          return { x: box.left + box.width / 2, y: box.top + box.height / 2, color: getComputedStyle(caption).color };
        });
        await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: initial.x, y: initial.y });
        assert.ok(await page.eval(color => {
          const link = document.getElementById('hero-recipe');
          const caption = document.getElementById('hero-caption');
          return link.matches(':hover') && getComputedStyle(caption.querySelector('strong')).color !== color
            && [link, caption, caption.querySelector('strong')].every(el => getComputedStyle(el).textDecorationLine === 'none');
        }, initial.color), 'Hover highlights the recipe title without an underline');
        await captureComponent(page, '#recipe-banner', 'banner-hover-1440');
        await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
      }
      const bannerHeight = () => page.eval(() => document.getElementById('hero-recipe').getBoundingClientRect().height);
      const firstHeight = await bannerHeight();
      await click('#banner-prev');
      assert.equal(await read('#banner-position'), '4 / 4');
      assert.equal(await read('#hero-caption strong'), 'Салат из горбуши и горошка');
      if (width !== 320) await captureComponent(page, '#recipe-banner', `banner-salad-${width}`);
      await click('#banner-next');
      await click('#banner-next');
      assert.equal(await read('#banner-position'), '2 / 4');
      assert.equal(await read('#hero-caption strong'), 'Гречка с горошком');
      assert.equal(await bannerHeight(), firstHeight);
      await captureComponent(page, '#recipe-banner', `recipe-banner-${width}`);
      await captureComponent(page, '.banner-controls', `banner-controls-${width}`);
      await click('#hero-recipe');
      assert.equal(await read('#recipe-title'), 'Гречка с горошком');
      await page.goto(await page.eval(() => location.href), { settleMs: 80 });
      await click('[data-action="recipe-back"]');
      assert.equal(await page.eval(() => document.activeElement.id), 'hero-recipe');
      assert.equal(await read('#banner-position'), '2 / 4');
      await click('#banner-prev');
      assert.equal(await read('#hero-caption strong'), 'Макароны с горбушей');
      await click('#box-recipes');
      if (width < 500) {
        assert.equal(await page.eval(() => document.activeElement.id), 'matches-heading');
        assert.ok(await page.eval(() => document.querySelector('#recipe-list .recipe-name').getBoundingClientRect().bottom < innerHeight));
      }
      await click('#result-pasta-salmon');
      await click('[data-action="recipe-back"]');
      assert.equal(await page.eval(() => document.activeElement.id), 'result-pasta-salmon');
      assert.ok(await page.eval(() => {
        const title = document.activeElement.querySelector('.recipe-name').getBoundingClientRect();
        return title.top >= document.querySelector('.masthead').getBoundingClientRect().bottom && title.bottom <= innerHeight;
      }), 'Returning from a recipe restores its card above the fold');
      await click('#catalog-basket');
      assert.equal(await page.eval(() => document.activeElement.id), 'results-heading');
      await page.goto(new URL('?box=custom#products', base), { settleMs: 80 });
      await click('[data-item="salmon"]');
      await click('#pantry-submit');
      assert.equal(await page.eval(() => document.querySelector('#recipe-list .recipe-card').dataset.recipe), 'salmon-pea-salad');
      await click('[data-panel="results"] .back');
      await click('[data-item="salmon"]');
      await click('[data-item="milk"]');
      await click('#pantry-submit');
      assert.equal(await page.eval(() => document.querySelector('#recipe-list .recipe-card').dataset.recipe), 'buckwheat-fruit');
      assert.match(await read('#recipe-list .recipe-status'), /сухофруктов/);
      await captureComponent(page, '#empty-state', `unmatched-${width}`);
      await click('[data-panel="results"] .back');
      await click('[data-item="buckwheat"]');
      await click('[data-item="beef"]');
      await click('#catalog-basket');
      await page.eval(() => {
        const input = document.querySelector('[data-basket-quantity="beef"]');
        input.value = 100;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      assert.equal(await read('#recipe-list .recipe-ready'), 'Хватит на 1 порцию');
      await click('[data-panel="results"] .back');
      assert.match(await read('#featured-buckwheat-beef .recipe-meta'), /1 порция/);
      await click('#pantry-submit');
      await captureComponent(page, '#recipe-list .recipe-card', `single-serving-${width}`);
      await click('#recipe-list .recipe-card');
      assert.match(await read('.detail-ingredients'), /75 г/);
      await click('[data-action="start-cooking"]');
      assert.match(await read('.step-supplies'), /75 г гречки/);
      await click('[data-action="next-step"]');
      assert.match(await read('.step-supplies'), /150–175 мл/);
      await click('[data-action="next-step"]');
      await click('[data-timer-action="toggle"]');
      await click('[data-action="recipe-overview"]');
      await page.goto(await page.eval(() => location.href), { settleMs: 80 });
      assert.equal(await page.eval(() => document.querySelector('.timer-return').dataset.phase), 'running');
      assert.ok(await page.eval(() => document.querySelector('.recipe-start .primary').getBoundingClientRect().height <= 52),
        'The resume label and its arrow fit on one line');
      await captureComponent(page, '.detail-intro', `overview-timer-${width}`);
      await click('.timer-return .timer-link');
      assert.equal(await read('#cook-heading'), 'Сварите гречку');
      await click('[data-action="next-step"]');
      assert.match(await read('.step-supplies'), /100 г тушёной говядины/);
      await click('[data-action="next-step"]');
      await click('[data-action="next-step"]');
      const finish = await page.eval(() => location.href);
      await click('[data-action="deduct-products"]');
      assert.match(await read('.finish-receipt'), /Продукты списаны/);
      await page.goto(finish, { settleMs: 80 });
      assert.equal(await page.eval(() => document.querySelectorAll('[data-action="deduct-products"]').length), 0);
      assert.ok(await page.eval(() => document.querySelector('.cook-finish .cook-actions .primary').getBoundingClientRect().height <= 52),
        'The finish navigation labels fit on one line');
      await captureComponent(page, '.cook-finish', `deducted-${width}`);
      await click('.cook-finish [data-view="results"]');
      if (width < 500) assert.equal(await page.eval(() => document.activeElement.id), 'matches-heading');
      await click('#catalog-basket');
      assert.equal(await page.eval(() => document.querySelector('[data-basket-quantity="buckwheat"]').value), '725');
      assert.equal(await page.eval(() => document.querySelector('[data-basket-quantity="beef"]')), null);
      await click('[data-panel="results"] .back');
      await click('#featured-pasta-salmon');
      await click('[data-action="recipe-back"]');
      assert.equal(await page.eval(() => document.activeElement.id), 'featured-pasta-salmon');
      if (width === 320) {
        await page.goto(new URL('?box=beef&view=cook&recipe=buckwheat-beef&step=6', base), { settleMs: 80 });
        await page.eval(() => {
          const save = Storage.prototype.setItem;
          Storage.prototype.setItem = function (key, value) {
            if (key === 'iz-korobki-inventory-v2') throw new DOMException('Storage full', 'QuotaExceededError');
            return save.call(this, key, value);
          };
        });
        await click('[data-action="deduct-products"]');
        assert.match(await read('.finish-receipt'), /до обновления страницы/);
        await click('[data-action="previous-step"]');
        await click('[data-action="next-step"]');
        assert.match(await read('.finish-receipt'), /до обновления страницы/);
      }
      assert.deepEqual(page.consoleErrors, []);
    } finally {
      await page.close();
    }
  }

  for (const width of [390, 1440]) {
    const page = await browser.newPage({ width, height: width === 390 ? 684 : 900, mobile: width === 390, reducedMotion: true });
    const click = selector => page.eval(selector => document.querySelector(selector).click(), selector);
    const read = selector => page.eval(selector => document.querySelector(selector).textContent, selector);
    try {
      await page.goto(new URL('?box=fish#products', base), { settleMs: 120 });
      for (const id of ['oats', 'corn']) {
        const tile = `[data-item="${id}"]`;
        assert.equal(await page.eval(selector => document.querySelector(selector).getAttribute('aria-pressed'), tile), 'false');
        await captureComponent(page, tile, `catalog-${id}-${width}`);
      }
      for (const id of ['buckwheat', 'oats', 'peas', 'corn']) await click(`[data-item="${id}"]`);
      assert.equal(await read('#box-recipes'), 'Показать 2 блюда →');
      assert.equal(await page.eval(() => document.querySelector('#featured-buckwheat-fruit').dataset.recipe), 'oatmeal-fruit');
      assert.equal(await page.eval(() => document.getElementById('featured-recipes').childElementCount), 6);
      await click('#box-recipes');
      assert.deepEqual(await page.eval(() => [...document.getElementById('recipe-list').children].map(card => card.dataset.recipe)),
        ['oatmeal-fruit', 'salmon-corn-salad']);
      await captureComponent(page, '#recipe-list', `swapped-results-${width}`);
      await page.eval(() => {
        const input = document.querySelector('[data-basket-quantity="oats"]');
        input.value = 40;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      assert.equal(await read('#result-oatmeal-fruit .recipe-status'), 'Хватит на 1 порцию');
      await click('#result-oatmeal-fruit');
      assert.match(await read('.detail-ingredients'), /Овсяные хлопья40 г.*Молоко200 мл/);
      assert.match(await read('#recipe-title'), /Молочная овсянка/);
      await captureComponent(page, '.detail-photo', `oatmeal-recipe-${width}`);
      await click('[data-action="start-cooking"]');
      assert.match(await read('.instruction'), /всыпьте хлопья/);
      await page.goto(await page.eval(() => location.href), { settleMs: 100 });
      assert.match(await read('.step-supplies'), /40 г.*200 мл/);
      await captureComponent(page, '.cook-table', `oatmeal-cook-${width}`);
      await click('[data-action="next-step"]');
      await click('[data-action="next-step"]');
      await click('[data-action="deduct-products"]');
      await click('[data-panel="cook"] [data-view="results"]');
      assert.equal(await page.eval(() => document.querySelector('[data-basket-quantity="oats"]')), null);
      await click('#result-salmon-corn-salad');
      assert.match(await read('.detail-ingredients'), /Кукуруза в банке120 г/);
      assert.equal(await page.eval(() => document.querySelector('.recipe-notes').textContent.includes('Из домашних запасов')), false);
      await click('[data-action="start-cooking"]');
      await click('[data-action="next-step"]');
      assert.match(await read('.instruction'), /кукурузу/);
      await captureComponent(page, '.cook-table', `corn-salad-cook-${width}`);
      assert.deepEqual(page.consoleErrors, []);
    } finally {
      await page.close();
    }
  }

  const rotating = await browser.newPage({ width: 390, height: 844, mobile: true, reducedMotion: false });
  try {
    await rotating.goto(new URL('?box=fish', base), { settleMs: 80 });
    const auto = await rotating.eval(async () => {
      const counter = document.getElementById('banner-position');
      const start = performance.now();
      const first = counter.textContent;
      while (counter.textContent === first && performance.now() - start < 7000) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      return { first, next: counter.textContent, elapsed: performance.now() - start, dish: document.getElementById('hero-recipe').dataset.recipe };
    });
    assert.equal(auto.first, '1 / 4');
    assert.equal(auto.next, '2 / 4');
    assert.equal(auto.dish, 'buckwheat-peas');
    assert.ok(auto.elapsed >= 4000 && auto.elapsed < 7000, 'The banner advances after five seconds');
    await checkBannerControls(rotating);
    await captureComponent(rotating, '.banner-controls', 'banner-autoplay-390');
    const paused = await rotating.eval(async () => {
      document.getElementById('banner-play').click();
      const current = document.getElementById('hero-recipe').href;
      await new Promise(resolve => setTimeout(resolve, 5200));
      return current === document.getElementById('hero-recipe').href && document.getElementById('banner-play').dataset.playing === 'false';
    });
    assert.ok(paused, 'The paused recipe and its link remain stable for a full interval');
    assert.deepEqual(rotating.consoleErrors, []);
  } finally {
    await rotating.close();
  }

  const switches = await browser.newPage({ width: 320, height: 844, mobile: true, reducedMotion: false });
  try {
    await switches.goto(new URL('?box=beef#products', base), { settleMs: 120 });
    const stable = await switches.eval(async () => {
      const frame = () => new Promise(requestAnimationFrame);
      for (const selector of ['.featured', '#products']) {
        document.querySelector(selector).scrollIntoView();
        await frame();
        await frame();
      }
      const grid = document.querySelector('#product-grid');
      const grain = grid.querySelector('[data-item="buckwheat"] .product-photo');
      const gallery = document.querySelector('#featured-recipes .dish-photo');
      for (const selector of ['[data-box="fish"]', '[data-shelf-filter="grains"]', '[data-shelf-filter="all"]']) {
        document.querySelector(selector).click();
        await frame();
        if (!grain.isConnected || !gallery.isConnected || grid.getAnimations({ subtree: true }).length) return false;
      }
      document.querySelector('[data-box="custom"]').click();
      document.querySelector('[data-shelf-filter="grains"]').click();
      const documentTop = node => node.getBoundingClientRect().top + scrollY;
      const galleryTop = documentTop(gallery);
      for (let tap = 0; tap < 3; tap++) {
        document.querySelector('[data-item="buckwheat"]').click();
        await frame();
        if (Math.abs(documentTop(gallery) - galleryTop) > 1) return false;
      }
      document.querySelector('#catalog-basket').click();
      const list = document.querySelector('#recipe-list');
      const photo = list.querySelector('.dish-photo');
      const width = photo.getBoundingClientRect().width;
      const photoTop = documentTop(photo);
      for (const filter of ['all', 'available']) {
        document.querySelector('[data-filter="' + filter + '"]').click();
        await frame();
        if (!photo.isConnected || photo.getBoundingClientRect().width !== width || list.getAnimations({ subtree: true }).length) return false;
        if (Math.abs(documentTop(photo) - photoTop) > 1) return false;
      }
      for (const box of ['fish', 'beef']) {
        document.querySelector('[data-panel="results"] .back').click();
        document.querySelector('[data-box="' + box + '"]').click();
        document.querySelector('#catalog-basket').click();
        const snapshots = [...list.querySelectorAll('.dish-photo')].map(node => ({
          node, x: node.getBoundingClientRect().left, y: documentTop(node),
        }));
        document.querySelector('[data-filter="all"]').click();
        await frame();
        for (const { node, x, y } of snapshots) {
          if (!node.isConnected || Math.abs(documentTop(node) - y) > 1 || Math.abs(node.getBoundingClientRect().left - x) > 1) return false;
        }
      }
      return true;
    });
    assert.ok(stable, 'Switching sets, categories and filters keeps common photographs without replaying entrance animations');
  } finally {
    await switches.close();
  }

  const shelfShort = await browser.newPage({ width: 320, height: 568, mobile: true, reducedMotion: true });
  try {
    for (const recipe of ['buckwheat-beef', 'buckwheat-peas']) {
      await shelfShort.goto(new URL(`?mode=shelves&view=cook&recipe=${recipe}&step=3`, base), { settleMs: 120, timeoutMs: 6000 });
      await shelfShort.eval(() => document.fonts.ready.then(() => true));
      await shelfShort.eval(() => {
        document.querySelector('[data-timer-action="toggle"]').click();
        document.querySelector('[data-timer-action="toggle"]').click();
      });
      const nextBottom = await shelfShort.eval(() => document.querySelector('[data-action="next-step"]').getBoundingClientRect().bottom);
      assert.ok(nextBottom <= 568, `${recipe}: next action fits with a paused timer at 320×568, bottom=${nextBottom}`);
      const barTop = () => shelfShort.eval(() => document.querySelector('.cook-actions').getBoundingClientRect().top);
      const timerBarTop = await barTop();
      await shelfShort.screenshot({ path: join(output, `shelf-timer-${recipe}-320x568.jpg`), quality: 88 });
      const nextWithShortcut = await shelfShort.eval(() => {
        document.querySelector('[data-action="next-step"]').click();
        return document.querySelector('[data-action="next-step"]').getBoundingClientRect().bottom;
      });
      assert.ok(nextWithShortcut <= 568, `${recipe}: next action fits with a timer shortcut at 320×568, bottom=${nextWithShortcut}`);
      assert.equal(await barTop(), timerBarTop, `${recipe}: the action bar stays at the same height between steps`);
    }
    for (const recipe of ['salmon-pea-salad', 'salmon-corn-salad']) {
      await shelfShort.goto(new URL(`?box=fish&view=cook&recipe=${recipe}&step=2`, base), { settleMs: 120 });
      await shelfShort.eval(() => document.fonts.ready.then(() => true));
      assert.ok(await shelfShort.eval(() => {
        const supplies = document.querySelector('.step-supplies').getBoundingClientRect();
        const action = document.querySelector('.cook-actions').getBoundingClientRect();
        return supplies.bottom <= action.top && action.bottom <= innerHeight &&
          [...document.querySelectorAll('.table-ingredient > span:last-child')].every(label => {
            const range = document.createRange();
            range.selectNodeContents(label);
            return [...range.getClientRects()].every(line => line.left >= supplies.left && line.right <= supplies.right);
          });
      }), `${recipe}: ingredient text and actions fit at 320×568`);
      await shelfShort.screenshot({ path: join(output, `${recipe}-320x568.jpg`), quality: 88 });
    }
  } finally {
    await shelfShort.close();
  }

  const compact = await browser.newPage({ width: 390, height: 684, mobile: true, reducedMotion: true });
  try {
    for (const [id, steps] of Object.entries(guides)) {
      const url = new URL(base);
      url.search = new URLSearchParams({ box: id.includes('salmon') ? 'fish' : 'beef', view: 'cook', recipe: id });
      assert.equal(await compact.goto(url.href, { settleMs: 120, timeoutMs: 6000 }), 'load');
      for (const step of steps) {
        const visible = await compact.eval(async () => {
          const tile = document.querySelector('.step-photo');
          const asset = getComputedStyle(tile).backgroundImage.match(/url\("(.*)"\)/)?.[1];
          const image = new Image();
          image.src = asset;
          await image.decode();
          return {
            image: tile.dataset.illustration,
            nextVisible: document.querySelector('[data-action="next-step"]').getBoundingClientRect().bottom <= innerHeight,
            suppliesClear: document.querySelector('.step-supplies').getBoundingClientRect().bottom <= document.querySelector('.cook-actions').getBoundingClientRect().top,
          };
        });
        assert.equal(visible.image, step.image);
        assert.deepEqual(await compact.eval(() => Array.from(document.querySelectorAll('[data-table-food]'), item => item.dataset.tableFood).sort()), [...step.ingredients].sort());
        assert.equal(visible.nextVisible, true, `${id}: «${step.title}» requires scrolling at 390×684`);
        assert.ok(visible.suppliesClear, `${id}: the action bar must leave the quantities visible`);
        if (step.image === 'porridge-buckwheat-fruit') await captureComponent(compact, '.cook-table', 'buckwheat-fruit-cook-390');
        await compact.eval(() => document.querySelector('[data-action="next-step"]').click());
      }
    }
    const timerUrl = new URL('?view=cook&recipe=buckwheat-beef&step=3', base).href;
    await compact.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `Date.now = () => 1000000 + Number(sessionStorage.getItem('review-clock') || 0)`,
    });
    const assertTimer = async (phase, time) => {
      const timer = await compact.eval(() => {
        const panel = document.querySelector('.cook-timer, .timer-return');
        return [panel.dataset.phase, panel.querySelector('.timer-time').textContent];
      });
      assert.deepEqual(timer, [phase, time]);
    };
    const click = selector => compact.eval(selector => document.querySelector(selector).click(), selector);
    async function advance(ms) {
      await compact.eval(async elapsed => {
        sessionStorage.setItem('review-clock', elapsed);
        await new Promise(resolve => setTimeout(resolve, 275));
      }, ms);
    }
    assert.equal(await compact.goto(timerUrl, { settleMs: 120, timeoutMs: 6000 }), 'load');
    await advance(30_000);
    await assertTimer('idle', '15:00');
    await click('[data-timer-action="toggle"]');
    await advance(40_000);
    await assertTimer('running', '14:50');
    await captureComponent(compact, '.cook-timer', 'timer-running-390');
    await click('[data-action="next-step"]');
    await advance(50_000);
    await assertTimer('running', '14:40');
    await captureComponent(compact, '.timer-return', 'timer-while-on-adjacent-step-390');
    await click('.timer-link');
    await assertTimer('running', '14:40');
    await click('[data-timer-action="toggle"]');
    await advance(70_000);
    await assertTimer('paused', '14:40');
    await captureComponent(compact, '.cook-timer', 'timer-paused-390');
    assert.equal(await compact.goto(timerUrl, { settleMs: 120, timeoutMs: 6000 }), 'load');
    await assertTimer('paused', '14:40');
    await click('[data-timer-action="toggle"]');
    await advance(950_000);
    await assertTimer('finished', '0:00');
    await captureComponent(compact, '.cook-timer', 'timer-finished-390');
    await click('[data-timer-action="reset"]');
    await assertTimer('idle', '15:00');
    assert.equal(await compact.eval(() => {
      const steps = Array.from(document.querySelectorAll('.cook-step'));
      return steps.every(step => step.getAttribute('aria-label').startsWith(step.textContent));
    }), true);
    await compact.eval(() => document.querySelector('[data-action="next-step"]').focus());
    assert.equal(await compact.eval(() => document.activeElement.matches(':focus-visible')), true);
    await captureComponent(compact, '.cook-actions', 'cook-navigation-focus-390');
    assert.deepEqual(compact.consoleErrors, []);
  } finally {
    await compact.close();
  }
  const short = await browser.newPage({ width: 320, height: 568, mobile: true, reducedMotion: true });
  try {
    await short.goto(new URL('?view=cook&recipe=buckwheat-beef&step=3', base), { settleMs: 120, timeoutMs: 6000 });
    await short.eval(() => document.fonts.ready.then(() => true));
    const controlsFit = selector => short.eval(selector => {
      return [selector, '[data-action="next-step"]'].every(selector => {
        const rect = document.querySelector(selector).getBoundingClientRect();
        return rect.bottom <= innerHeight && rect.top >= 0;
      });
    }, selector);
    assert.equal(await controlsFit('.cook-timer'), true, 'The timer and Next are both visible at 320×568');
    assert.ok(await short.eval(() => {
      const end = document.querySelector('.cook-timer').getBoundingClientRect().bottom;
      return end <= document.querySelector('.cook-actions').getBoundingClientRect().top;
    }), 'The mobile action bar clears the timer');
    assert.equal(await short.eval(() => document.querySelector('.companion').getAnimations().length), 0);
    await short.screenshot({ path: join(output, 'cook-timer-320x568.jpg') });
    await short.eval(() => {
      document.querySelector('[data-timer-action="toggle"]').click();
      document.querySelector('[data-action="next-step"]').click();
    });
    assert.equal(await controlsFit('.timer-return'), true, 'The timer shortcut and Next are both visible at 320×568');
  } finally {
    await short.close();
  }

  for (const width of [320, 390, 768]) {
    const moving = await browser.newPage({ width, height: width <= 390 ? 684 : 768, mobile: width < 600 });
    try {
      await moving.goto(new URL('?box=beef', base), { settleMs: 0, timeoutMs: 6000 });
      const overflow = await moving.eval(async () => {
        async function overflowingFrames() {
          let count = 0;
          for (let index = 0; index < 28; index++) {
            if (document.documentElement.scrollWidth > innerWidth) count++;
            await new Promise(resolve => requestAnimationFrame(resolve));
          }
          return count;
        }
        const initial = await overflowingFrames();
        document.querySelector('[data-panel="home"] [data-view="results"]').click();
        return initial + await overflowingFrames();
      });
      assert.equal(overflow, 0, `Companion animation overflows at ${width}px`);
    } finally {
      await moving.close();
    }
  }

  const calm = await browser.newPage({ width: 390, height: 684, mobile: true });
  try {
    await calm.goto(new URL('?mode=list', base), { settleMs: 120, timeoutMs: 6000 });
    const gait = await calm.eval(async () => {
      const actor = document.querySelector('.companion');
      const feet = [...actor.querySelectorAll('.gait-foot')];
      const arms = [...actor.querySelectorAll('.gait-arm')];
      const phases = new Set();
      let nearSwing = false;
      let farSwing = false;
      let biggestSwing = 0;
      let opposingArms = 0;
      let synchronizedArms = 0;
      const deadline = performance.now() + 5500;
      while (performance.now() < deadline) {
        if (actor.dataset.pose === 'walking' && 'walkReady' in actor.dataset) {
          const [far, near] = feet.map(foot => new DOMMatrix(foot.style.transform));
          phases.add([near.m41, near.m42, far.m41, far.m42].map(Math.round).join(','));
          nearSwing ||= near.m42 < 103 && far.m42 >= 103;
          farSwing ||= far.m42 < 101 && near.m42 >= 105;
          const angles = arms.map(arm => {
            const matrix = new DOMMatrix(arm.style.transform);
            const reflection = parseFloat(getComputedStyle(arm).scale) < 0 ? -1 : 1;
            return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI * reflection;
          });
          biggestSwing = Math.max(biggestSwing, ...angles.map(Math.abs));
          if (angles.every(angle => Math.abs(angle) > 2)) {
            if (angles[0] * angles[1] < 0) opposingArms++;
            else synchronizedArms++;
          }
        } else if (phases.size && actor.dataset.pose === 'standing') break;
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      return { nearSwing, farSwing, biggestSwing, opposingArms, synchronizedArms, phases: phases.size };
    });
    assert.ok(gait.nearSwing && gait.farSwing && gait.phases > 12,
      `Both legs visibly alternate support and swing across the entrance: ${JSON.stringify(gait)}`);
    assert.ok(gait.biggestSwing <= 6.01, 'Arm swing stays compact at walking speed');
    assert.ok(gait.opposingArms > 20 && gait.synchronizedArms === 0, 'Arm swings stay in opposition after the art is mirrored');
    const scrollResult = await calm.eval(async () => {
      const actor = document.querySelector('.companion');
      const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
      const deadline = performance.now() + 4500;
      while ((actor.dataset.pose !== 'standing' || actor.getBoundingClientRect().left >= innerWidth) && performance.now() < deadline) await delay(20);
      if (actor.dataset.pose !== 'standing') throw new Error('Companion did not arrive');
      const rig = actor.querySelector('.companion-gait');
      const standingArt = actor.querySelector('[data-pose-art="standing"]');
      if (getComputedStyle(rig).display === 'none' || Number(getComputedStyle(standingArt).opacity) !== 0) {
        throw new Error('The resting pose must show only the same rig used for walking');
      }
      const torso = rig.querySelector('.gait-torso');
      if ([...rig.querySelectorAll('.gait-arm')].some(arm => arm.parentElement !== torso.parentElement)) {
        throw new Error('Both arms must move with their attachment points on the torso');
      }
      const [far, near] = [...actor.querySelectorAll('.gait-foot')].map(foot => new DOMMatrix(foot.style.transform));
      if (Math.abs(near.m41 - far.m41) < 12) throw new Error('The resting feet must have separate points of support');
      const initial = actor.getBoundingClientRect();
      const initialWorldY = initial.top + scrollY;
      const samePosition = () => {
        const rect = actor.getBoundingClientRect();
        return Math.abs(rect.left - initial.left) < 1 && Math.abs(rect.top + scrollY - initialWorldY) < 1;
      };
      for (const top of [23, 62, 16, 42, 0]) {
        window.scrollTo({ top, behavior: 'instant' });
        await delay(55);
      }
      await delay(530);
      const smallScroll = samePosition() && actor.dataset.pose === 'standing';
      for (const top of [344, 15, 460, 30, 0]) {
        window.scrollTo({ top, behavior: 'instant' });
        await delay(55);
      }
      await delay(530);
      const reversals = samePosition() && actor.dataset.pose === 'standing';
      window.scrollTo({ top: 750, behavior: 'instant' });
      await delay(240);
      const pause = samePosition() && actor.getBoundingClientRect().bottom < 0;
      await delay(520);
      const after = actor.getBoundingClientRect();
      async function supportFrames(direction) {
        function read() {
          const { top, height } = actor.getBoundingClientRect();
          return { top: top + scrollY, feet: [...actor.querySelectorAll('.gait-foot')].map(foot => {
            const localY = new DOMMatrix(foot.style.transform).m42;
            return top + scrollY + localY * height / actor.offsetHeight;
          }) };
        }
        const planted = [0, 0];
        let previous = read();
        const deadline = performance.now() + 1050;
        while (performance.now() < deadline) {
          await new Promise(resolve => requestAnimationFrame(resolve));
          const current = read();
          if ((current.top - previous.top) * direction > .25) {
            current.feet.forEach((foot, index) => { if (Math.abs(foot - previous.feet[index]) < .2) planted[index]++; });
          }
          previous = current;
        }
        return planted;
      }
      const down = await supportFrames(1);
      window.scrollTo({ top: 0, behavior: 'instant' });
      await delay(780);
      const up = await supportFrames(-1);
      return {
        smallScroll,
        reversals,
        pause,
        slow: after.bottom > 0 && after.bottom < 25 && actor.dataset.activity === 'follow',
        sameSizeAndClearOfQuantities: Math.abs(after.height - initial.height) < 1
          && after.left >= -4 && after.right < document.querySelector('.product-card .amount-trigger').getBoundingClientRect().left,
        plantedDown: down.every(count => count >= 12),
        plantedUp: up.every(count => count >= 12),
      };
    });
    assert.deepEqual(scrollResult, { smallScroll: true, reversals: true, pause: true, slow: true, sameSizeAndClearOfQuantities: true, plantedDown: true, plantedUp: true });
  } finally {
    await calm.close();
  }

  const animated = await browser.newPage({ width: 390, height: 684, mobile: false });
  try {
    await animated.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `window.reviewRandom = .22; Math.random = () => window.reviewRandom;
        const readClock = performance.now.bind(performance);
        performance.now = () => readClock() + (window.reviewTimeJump || 0);`,
    });
    await animated.goto(new URL('?box=beef', base), { settleMs: 120, timeoutMs: 6000 });
    const waitForPose = async selector => {
      const found = await animated.eval(async selector => {
        const deadline = performance.now() + 12500;
        while (!document.querySelector(selector) && performance.now() < deadline) {
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
        return Boolean(document.querySelector(selector));
      }, selector);
      assert.ok(found, selector);
    };
    await waitForPose('.companion[data-pose="standing"][data-walk-ready][data-rise-ready]');
    await waitForPose('.companion[data-gesture="sit"][data-pose="rising"]');
    await captureComponent(animated, '.companion', 'companion-halfway-390');
    await waitForPose('.companion[data-pose="seated"]:not([data-gesture])');
    const anchor = await animated.eval(() => {
      const { left, top } = document.querySelector('.companion').getBoundingClientRect();
      return { x: Math.floor(left + 12), y: Math.floor(top + 14) };
    });
    await animated.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...anchor });
    assert.equal(await animated.eval(() => document.querySelector('.companion').dataset.pose), 'seated');
    await animated.eval(() => { window.reviewRandom = .6; });
    await waitForPose('.companion[data-gesture="rise"][data-pose="rising"]');
    await waitForPose('.companion[data-activity="cross"][data-pose="walking"]');
    const keepsDocumentPosition = await animated.eval(async () => {
      const actor = document.querySelector('.companion');
      const before = actor.getBoundingClientRect();
      const worldY = before.top + scrollY;
      window.scrollTo({ top: 545, behavior: 'instant' });
      const initial = actor.getBoundingClientRect();
      if (Math.abs(worldY - initial.top - scrollY) > 1 || Math.abs(before.left - initial.left) > 1) return false;
      await new Promise(resolve => setTimeout(resolve, 540));
      return actor.dataset.activity === 'follow';
    });
    assert.equal(keepsDocumentPosition, true, 'A rapid scroll leaves the mascot at its document position before it walks down');
    await waitForPose('.companion[data-pose="standing"]');
    const clearsPantryActions = await animated.eval(() => {
      const actor = document.querySelector('.companion').getBoundingClientRect();
      return [...document.querySelectorAll('.pantry-actions p, .pantry-actions button')].every(node => {
        const box = node.getBoundingClientRect();
        return actor.right <= box.left || actor.left >= box.right || actor.bottom <= box.top || actor.top >= box.bottom;
      });
    });
    assert.equal(clearsPantryActions, true, 'The mascot stops clear of the pantry count and action button');
    await captureComponent(animated, '.companion', 'companion-after-scroll-390');
    await animated.eval(() => document.querySelector('[data-panel="home"] [data-view="results"]').click());
    assert.ok(await animated.eval(() => document.querySelector('.companion').getBoundingClientRect().left >= innerWidth),
      'A new screen starts the companion outside the right edge');
    await waitForPose('.companion[data-activity="enter"][data-pose="standing"]');
    await captureComponent(animated, '.companion', 'companion-after-side-entrance-390');
    const exitsRight = await animated.eval(() => {
      const actor = document.querySelector('.companion').getBoundingClientRect();
      window.reviewRandom = .99;
      window.reviewTimeJump = 60000;
      return (actor.left + actor.right) / 2 > document.documentElement.clientWidth / 2;
    });
    await waitForPose('.companion[data-activity="leave"][data-pose="standing"]');
    assert.ok(await animated.eval(right => {
      const actor = document.querySelector('.companion').getBoundingClientRect();
      return right ? actor.left >= document.documentElement.clientWidth : actor.right <= 0;
    }, exitsRight), 'The mascot fully clears the nearest edge before returning');
    await waitForPose('.companion[data-activity="return"][data-pose="standing"]');
    assert.ok(await animated.eval(() => document.querySelector('.companion').getBoundingClientRect().right <= innerWidth));
    assert.deepEqual(animated.consoleErrors, []);
  } finally {
    await animated.close();
  }
  console.log('Интерфейс проверен на ширинах 320, 390, 768, 1024 и 1440 px.');
} finally {
  await browser?.close();
  server.close();
}
