import { boxes, defaultQuantities, foods, recipes } from './data.mjs';
import { guides, waterMeasure } from './cooking.mjs';
import { cookIcon } from './cook-icons.mjs';
import { readTimer, toggleTimer } from './cook-timer.mjs';
import { cookingCompanion } from './companion.mjs';
import { findNearestRecipe, getRecipeMatches, missingIngredients, portionRecipe, recipeVersions } from './match.mjs';
import { createRecipeBanner } from './recipe-banner.mjs';

const byId = id => document.getElementById(id);
const number = new Intl.NumberFormat('ru-RU');
const plurals = new Intl.PluralRules('ru-RU');
const presets = { ...boxes, custom: { label: 'Свой набор', items: Object.keys(foods).map(id => [id, 0]) } };
const allRecipeVersions = recipes.flatMap(recipeVersions);
const recipeById = Object.fromEntries(allRecipeVersions.map(recipe => [recipe.id, recipe]));
const panels = [...document.querySelectorAll('[data-panel]')];
const shelfMode = new URLSearchParams(location.search).get('mode') !== 'list';
const shelfCategories = [
  ['all', 'Все продукты'],
  ['grains', 'Крупы и макароны', 'buckwheat'],
  ['cans', 'Консервы', 'peas'],
  ['other', 'Остальное', 'fruit'],
];
const shelfByFood = { buckwheat: 'grains', oats: 'grains', pasta: 'grains', beef: 'cans', salmon: 'cans', peas: 'cans', corn: 'cans' };
let activeShelf = 'all';
if (shelfMode) {
  document.body.classList.add('shelf-mode');
  byId('catalog-basket').hidden = false;
  byId('products-heading').textContent = 'Какие продукты у вас есть?';
  const hint = el('p', 'catalog-hint', 'Соберите свой набор или выберите готовый.');
  byId('products-heading').after(hint);
}
const storageKey = 'iz-korobki-inventory-v2';
const deductions = new Set();
let inventoryPersisted = true;
const inventories = readInventories();
const placeCompanion = cookingCompanion();
const timerStorageKey = 'iz-korobki-cook-timers-v1';
const timers = new Map();
const progressKey = 'iz-korobki-cook-progress-v1';
const cookProgress = new Map();
try {
  const stored = JSON.parse(sessionStorage.getItem(progressKey) || '{}');
  for (const [key, state] of Object.entries(stored)) {
    const steps = guides[key.split(':').at(-1)];
    if (!steps || !state) continue;
    if (Number.isInteger(state?.position) && Number.isInteger(state.reached) &&
        state.position >= 1 && state.position <= state.reached && state.reached <= steps.length + 1) {
      cookProgress.set(key, state);
    }
  }
} catch {}
try {
  for (const [key, value] of JSON.parse(sessionStorage.getItem(timerStorageKey) || '[]')) {
    if (Number.isFinite(value?.deadline) || Number.isFinite(value?.remaining)) timers.set(key, value);
  }
} catch {}
let route = readRoute();
const recipeBanner = createRecipeBanner(allRecipeVersions, meta);
// Older sessions stored a single two-serving cook per dish.
for (const recipe of recipes) {
  const key = cookKey(route.box, recipe);
  if (cookProgress.has(recipe.id)) {
    if (!cookProgress.has(key)) cookProgress.set(key, cookProgress.get(recipe.id));
    cookProgress.delete(recipe.id);
  }
  for (const [index] of guides[recipe.id].entries()) {
    const old = recipe.id + ':' + (index + 1);
    if (!timers.has(old)) continue;
    const scoped = key + ':' + (index + 1);
    if (!timers.has(scoped)) timers.set(scoped, timers.get(old));
    timers.delete(old);
  }
}
let filter = 'available';
let timerInterval;
let refreshTimer;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, className, attributes = {}) {
  const node = el('button', className, text);
  node.type = 'button';
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

function format(value, forms) {
  return number.format(value) + ' ' + (forms[plurals.select(value)] ?? forms.many);
}

function amount(id, value) {
  return number.format(value) + ' ' + foods[id].unit;
}

function deficit(missing) {
  return missing.map(item => amount(item.id, item.amount) + ' ' + foods[item.id].genitive).join(', ');
}

function readInventories() {
  let stored = {};
  try { stored = JSON.parse(sessionStorage.getItem(storageKey)) || {}; } catch {}
  if (Array.isArray(stored.deductions)) {
    for (const id of stored.deductions) if (typeof id === 'string') deductions.add(id);
  }
  return Object.fromEntries(Object.entries(presets).map(([box, preset]) => [
    box,
    Object.fromEntries(preset.items.map(([id, quantity]) => {
      const saved = stored[box]?.[id];
      return [id, Number.isSafeInteger(saved?.quantity) && saved.quantity >= 0 && typeof saved.present === 'boolean'
        ? saved : { quantity, present: quantity > 0 }];
    })),
  ]));
}

function saveInventories() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ ...inventories, deductions: [...deductions] }));
    inventoryPersisted = true;
  } catch {
    inventoryPersisted = false;
  }
}

function cookKey(box, recipe) {
  return box + ':' + recipe.servings + ':' + recipe.id;
}

function readRoute() {
  const params = new URLSearchParams(location.search);
  const requested = params.get('box');
  const box = Object.hasOwn(presets, requested) ? requested : shelfMode ? 'custom' : 'beef';
  const recipeId = params.get('recipe');
  const base = Object.hasOwn(recipeById, recipeId) ? recipeById[recipeId] : undefined;
  const servings = Number(params.get('servings'));
  const recipe = base && portionRecipe(base, servings >= 1 && servings <= base.servings && Number.isInteger(servings) ? servings : base.servings);
  const requestedView = params.get('view');
  let view = 'home';
  if (requestedView === 'results') view = 'results';
  if (recipe && (requestedView === 'recipe' || requestedView === 'cook')) view = requestedView;
  const requestedStep = Number(params.get('step')) || 1;
  const step = view === 'cook' ? Math.min(guides[recipe.id].length + 1, Math.max(1, Math.trunc(requestedStep))) : 1;
  const origin = history.state?.from ?? params.get('from');
  return { box, view, recipe, step, from: ['home', 'banner'].includes(origin) ? origin : 'results' };
}

function navigate(view, options = {}) {
  const { box = route.box, recipe = route.recipe, step = 1, from = route.from, replace = false, showProducts = false, focusId } = options;
  const url = new URL(location.href);
  url.hash = '';
  url.searchParams.delete('from');
  url.searchParams.set('box', box);
  if (view === 'home') url.searchParams.delete('view');
  else url.searchParams.set('view', view);
  if (view === 'recipe' || view === 'cook') url.searchParams.set('recipe', recipe.id);
  else url.searchParams.delete('recipe');
  if ((view === 'recipe' || view === 'cook') && recipe.servings !== recipeById[recipe.id].servings) url.searchParams.set('servings', recipe.servings);
  else url.searchParams.delete('servings');
  if (view === 'cook') url.searchParams.set('step', step);
  else url.searchParams.delete('step');
  history[replace ? 'replaceState' : 'pushState']({ from, focusId, bannerRecipe: options.bannerRecipe }, '', url);
  route = readRoute();
  renderRoute(!replace, showProducts, focusId);
}

function inventory() {
  return Object.fromEntries(Object.entries(inventories[route.box]).map(([id, item]) => [id, item.present ? item.quantity : 0]));
}

function dishCount(count) {
  return format(count, { one: 'блюдо', few: 'блюда', many: 'блюд' });
}

function portionCount(count, accusative = false) {
  return format(count, { one: accusative ? 'порцию' : 'порция', few: 'порции', many: 'порций' });
}

function renderHero(matches, cta) {
  const preset = shelfMode && route.box !== 'custom';
  const primary = byId('box-recipes');
  const link = byId('hero-products');
  primary.hidden = !preset;
  primary.className = preset ? 'button primary' : 'button';
  primary.textContent = cta + ' →';
  link.className = preset ? 'quiet' : 'button primary';
  link.textContent = preset ? 'Уточнить состав ↓' : 'Выбрать продукты ↓';
  const copy = document.querySelector('.hero-copy');
  if (copy.dataset.box !== route.box) {
    copy.dataset.box = route.box;
    copy.querySelector('h1').replaceChildren(preset ? 'Ваш набор ' + presets[route.box].label.toLowerCase() : 'Ужин из того, что есть дома', el('span', '', '.'));
    copy.querySelector('p').textContent = preset
      ? 'Мы уже отметили продукты из коробки. Можно сразу выбрать блюдо или уточнить, что осталось.'
      : 'Отметьте продукты, которые есть дома. Подберём блюдо и покажем, как его приготовить.';
  }
  const ready = matches.filter(match => match.available);
  const partial = matches.filter(match => match.overlap);
  const selection = ready.length ? ready : partial.length ? partial : matches;
  const hasProducts = Object.values(inventory()).some(quantity => quantity > 0);
  const note = ready.length || !hasProducts ? '' : partial.length ? 'Нужны ещё продукты' : 'Из каталога';
  recipeBanner.update(route.box, selection.map(match => match.recipe), note);
}

function updatePantrySummary() {
  const stock = inventory();
  const matches = getRecipeMatches(recipes, stock);
  const available = matches.filter(match => match.available).length;
  const shortageLabel = shelfMode ? 'Чего не хватает' : 'Посмотреть, чего не хватает';
  const cta = available ? 'Показать ' + dishCount(available) : matches.some(m => m.overlap) ? shortageLabel : 'Посмотреть подбор';
  byId('pantry-submit-label').textContent = cta;
  if (route.view === 'home') {
    renderHero(matches, cta);
    renderFeatured(matches);
  }
  let summary;
  if (shelfMode) {
    const count = Object.values(stock).filter(value => value > 0).length;
    const products = format(count, { one: 'продукт', few: 'продукта', many: 'продуктов' });
    summary = 'В корзине ' + products;
    byId('pantry-submit').disabled = count === 0;
    const basket = byId('catalog-basket');
    basket.dataset.filled = String(count > 0);
    basket.setAttribute('aria-label', 'Корзина, ' + products);
    basket.querySelector('.catalog-basket-count').textContent = count;
  } else {
    summary = available ? dishCount(available) + ' без докупки' : 'Пока нет блюд без докупки';
  }
  const status = byId('pantry-count');
  if (status.textContent !== summary) status.textContent = summary;
}

function imageTile(className, key, id) {
  const image = el('span', className);
  image.dataset[key] = id;
  image.setAttribute('aria-hidden', 'true');
  return image;
}

function showShelf(category) {
  activeShelf = category;
  for (const option of byId('shelf-categories').children) {
    option.setAttribute('aria-pressed', String(option.dataset.shelfFilter === category));
  }
  for (const tile of byId('product-grid').children) {
    const id = tile.dataset.item;
    const item = inventories[route.box][id];
    tile.hidden = !item || (category !== 'all' && (shelfByFood[id] || 'other') !== category);
    tile.setAttribute('aria-pressed', String(Boolean(item?.present && item.quantity > 0)));
  }
}

function buildCatalog() {
  const filters = byId('shelf-categories');
  filters.hidden = false;
  filters.replaceChildren(...shelfCategories.map(([id, label, food]) => {
    const option = button('', 'catalog-category', { 'data-shelf-filter': id, 'aria-controls': 'product-grid' });
    const figure = el('span', 'catalog-category-figure');
    figure.setAttribute('aria-hidden', 'true');
    figure.append(food ? imageTile('product-photo', 'food', food) : el('span', 'catalog-all-mark'));
    option.append(figure, el('span', '', label));
    return option;
  }));
  byId('product-grid').replaceChildren(...Object.keys(foods).map(id => {
    const tile = button('', 'catalog-tile', {
      'data-item': id,
      'data-action': 'toggle-product',
    });
    const figure = el('span', 'catalog-figure');
    figure.append(imageTile('product-photo', 'food', id));
    const indicator = el('span', 'catalog-indicator');
    indicator.setAttribute('aria-hidden', 'true');
    tile.append(figure, el('span', 'catalog-name', foods[id].name), indicator);
    return tile;
  }));
}

function toggleProduct(tile) {
  const id = tile.dataset.item;
  const item = inventories[route.box][id];
  item.present = !(item.present && item.quantity > 0);
  if (item.present && item.quantity === 0) item.quantity = defaultQuantities[id];
  tile.setAttribute('aria-pressed', String(item.present));
  saveInventories();
  updatePantrySummary();
}

function stepSupplies(recipe, stage) {
  const supplies = el('div', 'step-supplies');
  if (stage.measure) {
    const note = el('div', 'step-note');
    const detail = el('div');
    const measure = typeof stage.measure === 'function' ? stage.measure(recipe) : stage.measure;
    detail.append(el('span', 'supplies-label', stage.hint), el('strong', 'measure', measure));
    note.append(cookIcon(stage.icon, 'cook-icon'), detail);
    supplies.append(note);
  }
  if (stage.ingredients.length) {
    const list = el('ul', 'table-ingredients measure');
    list.setAttribute('aria-label', 'Отмерьте для этого шага');
    for (const [id, quantity] of recipe.ingredients) {
      if (!stage.ingredients.includes(id)) continue;
      const tile = el('li', 'table-ingredient');
      tile.dataset.tableFood = id;
      tile.append(imageTile('product-photo', 'food', id), el('span', '', amount(id, quantity) + ' ' + foods[id].genitive));
      list.append(tile);
    }
    supplies.append(el('p', 'supplies-label', 'Отмерьте'), list);
  }
  return supplies;
}

function updateRow(row, id, refreshInput = true) {
  const item = inventories[route.box][id];
  const quantity = amount(id, item.quantity);
  const trigger = row.querySelector('[data-amount-toggle]');
  row.classList.toggle('picked', item.present && item.quantity > 0);
  row.querySelector('[data-present]').checked = item.present;
  trigger.textContent = quantity;
  trigger.setAttribute('aria-label', quantity + ', изменить количество ' + foods[id].genitive);
  if (refreshInput) row.querySelector('[data-quantity]').value = item.quantity;
  row.querySelector('[data-delta="-1"]').disabled = item.quantity === 0;
}

function setAmountEditor(trigger, open) {
  const editor = byId(trigger.getAttribute('aria-controls'));
  trigger.setAttribute('aria-expanded', String(open));
  editor.hidden = !open;
  if (open) {
    const actionTop = byId('pantry-submit').parentElement.getBoundingClientRect().top;
    const availableBottom = Math.min(innerHeight, actionTop);
    const overlap = editor.getBoundingClientRect().bottom + 8 - availableBottom;
    if (overlap > 0) window.scrollBy({ top: overlap, behavior: 'instant' });
  }
}

function quantityIncrement(id) {
  return foods[id].unit === 'г' ? 25 : 50;
}

function quantityInput(id) {
  const food = foods[id];
  const input = el('input');
  input.type = 'number';
  input.inputMode = 'numeric';
  input.min = '0';
  input.step = '1';
  input.setAttribute('aria-label', 'Количество ' + food.genitive + ', ' + (food.unit === 'г' ? 'граммы' : 'миллилитры'));
  return input;
}

function renderPantry() {
  const picker = byId('box-picker');
  if (!picker.childElementCount) {
    const options = shelfMode ? ['custom', ...Object.keys(boxes)] : Object.keys(presets);
    picker.replaceChildren(...options.map(id => button(presets[id].label, 'option', { 'data-box': id })));
  }
  for (const option of picker.children) option.setAttribute('aria-pressed', String(option.dataset.box === route.box));

  if (shelfMode) {
    if (!byId('product-grid').childElementCount) buildCatalog();
    showShelf(activeShelf);
    return;
  }

  const cards = Object.keys(inventories[route.box]).map(id => {
    const food = foods[id];
    const card = el('article', 'product-card');
    card.dataset.item = id;
    const label = el('label', 'product-label');
    const check = el('input');
    check.type = 'checkbox';
    check.dataset.present = '';
    label.append(imageTile('product-photo', 'food', id), check, el('span', 'product-name', food.name));

    const trigger = button('', 'amount-trigger', {
      'data-amount-toggle': '', 'aria-expanded': 'false', 'aria-controls': 'amount-' + id,
    });
    const controls = el('div', 'amount-controls');
    controls.id = 'amount-' + id;
    controls.hidden = true;
    const input = quantityInput(id);
    input.dataset.quantity = '';
    const subtract = button('−', 'amount-button', { 'data-delta': '-1', 'aria-label': 'Уменьшить количество ' + food.genitive });
    const add = button('+', 'amount-button', { 'data-delta': '1', 'aria-label': 'Увеличить количество ' + food.genitive });
    const unit = el('span', 'amount-unit', food.unit);
    controls.append(subtract, input, unit, add);
    card.append(label, trigger, controls);
    updateRow(card, id);
    return card;
  });
  byId('product-grid').replaceChildren(...cards);
}

function setQuantity(row, value, refreshInput = true) {
  const id = row.dataset.item;
  const item = inventories[route.box][id];
  item.present = value > 0 && (item.present || item.quantity === 0);
  item.quantity = value;
  updateRow(row, id, refreshInput);
  saveInventories();
  updatePantrySummary();
}

function meta(recipe) {
  const node = el('span', 'recipe-meta');
  node.append(el('span', '', recipe.minutes + ' мин'), el('span', '', portionCount(recipe.servings)));
  return node;
}

function dishWithBadges(recipe, className) {
  const media = el('span', 'recipe-photo ' + className);
  media.append(imageTile('dish-photo', 'dish', recipe.id), meta(recipe));
  return media;
}

function card(recipe) {
  const node = button('', 'recipe-card', { 'data-recipe': recipe.id });
  const content = el('span', 'recipe-card-copy');
  content.append(el('span', 'recipe-name', recipe.title), el('span', 'recipe-summary', recipe.summary));
  const media = dishWithBadges(recipe, 'recipe-card-media');
  node.append(content, media);
  return node;
}

function setCardPortions(card, recipe) {
  if (card.dataset.servings === String(recipe.servings)) return;
  card.dataset.servings = recipe.servings;
  card.querySelector('.recipe-meta span:last-child').textContent = portionCount(recipe.servings);
}

function renderFeatured(matches) {
  const gallery = byId('featured-recipes');
  for (const { recipe } of matches) {
    const slotId = 'featured-' + (recipe.variantOf ?? recipe.id);
    let tile = byId(slotId);
    if (!tile) {
      tile = card(recipe);
      tile.id = slotId;
      gallery.append(tile);
    } else if (tile.dataset.recipe !== recipe.id) {
      tile.dataset.recipe = recipe.id;
      tile.querySelector('.recipe-name').textContent = recipe.title;
      tile.querySelector('.recipe-summary').textContent = recipe.summary;
      tile.querySelector('.dish-photo').dataset.dish = recipe.id;
      tile.querySelector('.recipe-meta span').textContent = recipe.minutes + ' мин';
    }
    setCardPortions(tile, recipe);
  }
}

function renderBasketTable() {
  const table = byId('basket-table');
  const placed = Object.entries(inventory()).filter(([, quantity]) => quantity > 0);
  const header = el('div', 'basket-table-head');
  const title = el('h2', '', 'Продукты');
  title.id = 'basket-table-heading';
  header.append(title);
  table.replaceChildren(header);
  if (placed.length > 3) {
    const jump = button('К рецептам ↓', 'quiet basket-jump', { 'data-action': 'jump-recipes' });
    header.append(jump);
  }
  if (placed.length) {
    const list = el('ul', 'basket-ingredients');
    for (const [id, quantity] of placed) {
      const food = foods[id];
      const tile = el('li', 'basket-ingredient');
      const name = el('span', 'basket-food-name', food.name);
      name.dataset.basketFood = id;
      const field = el('div', 'basket-amount');
      const input = quantityInput(id);
      input.dataset.basketQuantity = id;
      input.value = quantity;
      const value = el('label', 'basket-value');
      const unit = el('span', '', food.unit);
      unit.setAttribute('aria-hidden', 'true');
      value.append(input, unit);
      const adjustment = amount(id, quantityIncrement(id));
      const subtract = button('−', 'basket-step', { 'data-basket-delta': '-1', 'aria-label': 'Уменьшить количество ' + food.genitive + ' на ' + adjustment });
      const add = button('+', 'basket-step', { 'data-basket-delta': '1', 'aria-label': 'Увеличить количество ' + food.genitive + ' на ' + adjustment });
      add.disabled = !Number.isSafeInteger(quantity + quantityIncrement(id));
      field.append(subtract, value, add);
      tile.append(imageTile('product-photo', 'food', id), name, field);
      list.append(tile);
    }
    const feedback = el('span', 'visually-hidden');
    feedback.id = 'basket-feedback';
    feedback.setAttribute('role', 'status');
    table.append(list, feedback);
  } else {
    const link = el('a', 'quiet', 'Выбрать продукты →');
    link.href = '#products';
    link.dataset.view = 'home';
    table.append(el('p', 'basket-empty', 'В корзине пока пусто.'), link);
  }
  table.hidden = false;
}

function updateBasketQuantity(input, quantity) {
  const id = input.dataset.basketQuantity;
  const field = input.closest('.basket-amount');
  const subtract = field.querySelector('[data-basket-delta="-1"]');
  const add = field.querySelector('[data-basket-delta="1"]');
  const atLimit = !Number.isSafeInteger(quantity + quantityIncrement(id));
  if (quantity === 0 && document.activeElement === subtract) add.focus({ preventScroll: true });
  if (atLimit && document.activeElement === add) subtract.focus({ preventScroll: true });
  subtract.disabled = quantity === 0;
  add.disabled = atLimit;
  const item = inventories[route.box][id];
  item.quantity = quantity;
  item.present = quantity > 0;
  saveInventories();
  updatePantrySummary();
  renderResults();
}

function renderResults() {
  const stock = inventory();
  const matches = getRecipeMatches(recipes, stock);
  const available = matches.filter(match => match.available);
  const count = byId('result-count').querySelector('strong');
  const summary = dishCount(available.length);
  if (count.textContent !== summary) count.textContent = summary;
  for (const option of byId('filters').querySelectorAll('button')) {
    option.setAttribute('aria-pressed', String(option.dataset.filter === filter));
  }

  const empty = !available.length;
  const hasProducts = Object.values(stock).some(quantity => quantity > 0);
  const notice = byId('empty-state');
  notice.hidden = !empty || (!hasProducts && filter === 'all');
  let lead = available.length === 1 ? available[0] : null;
  if (empty && hasProducts) lead = findNearestRecipe(matches);
  notice.textContent = !hasProducts ? 'Выберите продукты для подбора рецептов.' :
    lead ? 'Ближе всего к вашему набору' : 'Для этих продуктов пока нет рецепта.';
  if (empty && hasProducts && !lead && filter === 'available') {
    notice.append(' ', button('Изменить продукты →', 'quiet', { 'data-action': 'edit-products' }));
  }
  let shown = available;
  if (filter === 'all') {
    const first = empty && lead ? [lead] : available;
    shown = [...first, ...matches.filter(match => !match.available && match !== lead)];
  }
  else if (empty && lead) shown = [lead];
  const list = byId('recipe-list');
  const visible = new Set(shown.map(match => match.recipe.id));
  const previous = new Map();
  for (const node of Array.from(list.children)) {
    if (visible.has(node.dataset.recipe)) previous.set(node.dataset.recipe, node);
    else node.remove();
  }
  for (const [index, match] of shown.entries()) {
    let node = previous.get(match.recipe.id);
    if (!node) {
      node = card(match.recipe);
      node.id = 'result-' + match.recipe.id;
      node.querySelector('.recipe-card-copy').append(el('span', 'recipe-status'));
    }
    node.classList.toggle('recipe-lead', match === lead);
    if (list.children[index] !== node) list.insertBefore(node, list.children[index] || null);
    const status = node.querySelector('.recipe-status');
    status.className = 'recipe-status ' + (match.available ? 'recipe-ready' : 'recipe-missing');
    setCardPortions(node, match.recipe);
    status.textContent = !match.available ? 'Не хватает ' + deficit(match.missing) :
      match.recipe.servings < recipeById[match.recipe.id].servings ? 'Хватит на ' + portionCount(match.recipe.servings, true) : 'Всё есть';
  }
}

function heading(text, id) {
  const node = el('h1', '', text);
  node.id = id;
  node.tabIndex = -1;
  return node;
}

function renderRecipe() {
  const recipe = route.recipe;
  document.querySelector('[data-action="recipe-back"]').textContent = route.from === 'banner' ? '← На главную' : '← К выбору';
  const missing = missingIngredients(recipe, inventory());
  const intro = el('header', 'detail-intro');
  const progress = cookProgress.get(cookKey(route.box, recipe));
  const canResume = progress?.reached > 1 && progress.position <= guides[recipe.id].length;
  const cookLabel = canResume ? 'Продолжить готовить →' : !missing.length ? 'Начать готовить →' : 'Посмотреть шаги →';
  const start = el('div', 'recipe-start');
  start.append(button(cookLabel, 'button primary', { 'data-action': 'start-cooking' }),
    el('span', 'step-count', format(guides[recipe.id].length, { one: 'шаг', few: 'шага', many: 'шагов' })));
  intro.append(heading(recipe.title, 'recipe-title'), el('p', 'lead', recipe.summary), start);
  if (progress && progress.position <= guides[recipe.id].length) renderCookTimer(guides[recipe.id], 0, intro);

  const prep = el('section', 'recipe-prep');
  const title = el('h2', '', 'Ингредиенты');
  title.id = 'ingredients-heading';
  prep.setAttribute('aria-labelledby', title.id);
  const list = el('ul', 'detail-ingredients');
  for (const [id, quantity] of recipe.ingredients) {
    const row = el('li');
    const name = el('span', 'ingredient-name', foods[id].name);
    const short = missing.find(item => item.id === id);
    if (short) name.append(el('small', 'ingredient-shortage', 'Не хватает ' + amount(id, short.amount)));
    row.append(imageTile('product-photo', 'food', id), name, el('strong', '', amount(id, quantity)));
    list.append(row);
  }
  const notes = el('dl', 'recipe-notes');
  const pantry = [recipe.waterPerServing && waterMeasure(recipe), recipe.waterPerServing ? recipe.pantry?.toLowerCase() : recipe.pantry].filter(Boolean).join(', ');
  if (pantry) notes.append(el('dt', '', 'Из домашних запасов'), el('dd', '', pantry));
  notes.append(el('dt', '', 'Посуда'), el('dd', '', recipe.equipment));
  prep.append(title, list, notes);
  byId('recipe-detail').replaceChildren(intro, dishWithBadges(recipe, 'detail-photo'), prep);
}

function renderSteps(steps, step, reached) {
  const list = el('ol', 'cook-steps');
  list.setAttribute('aria-label', step > steps.length ? 'Все этапы пройдены' : `Этап ${step} из ${steps.length}`);
  for (const [index, stage] of steps.entries()) {
    const position = index + 1;
    const active = position === step;
    const complete = position < reached && !active;
    const item = el('li');
    item.dataset.stage = active ? 'current' : complete ? 'complete' : position === reached ? 'visited' : 'upcoming';
    const stateLabel = complete ? ', пройден' : item.dataset.stage === 'visited' ? ', можно вернуться' : '';
    const control = button('', 'cook-step', { 'data-step': String(position), 'aria-label': `${stage.label}. Этап ${position}. ${stage.title}${stateLabel}` });
    if (active) control.setAttribute('aria-current', 'step');
    control.disabled = active || position > reached;
    const mark = el('span', 'step-mark');
    mark.append(cookIcon(stage.icon, 'cook-icon'));
    if (complete) mark.append(cookIcon('check', 'step-check'));
    control.append(mark, el('span', 'step-label', stage.label));
    item.append(control);
    list.append(item);
  }
  return list;
}

const timerLabels = {
  idle: ['Таймер', 'Запустить'], running: ['Осталось', 'Пауза'],
  paused: ['На паузе', 'Продолжить'], finished: ['Время вышло', 'Ещё раз'],
};

function saveCookTimers() {
  try { sessionStorage.setItem(timerStorageKey, JSON.stringify([...timers])); } catch {}
}

function renderCookTimer(steps, step, top, copy) {
  const recipe = cookKey(route.box, route.recipe);
  const current = steps[step - 1];
  const index = current?.timerSeconds ? step - 1 : steps.findIndex((stage, index) => stage.timerSeconds && timers.has(`${recipe}:${index + 1}`));
  if (index < 0 || step > steps.length) return;

  const { timerSeconds } = steps[index];
  const key = `${recipe}:${index + 1}`;
  const isCurrent = index === step - 1;
  const panel = el('div', isCurrent ? 'cook-timer' : 'timer-return');
  const time = el('span', 'timer-time');
  time.setAttribute('role', 'timer');
  time.setAttribute('aria-label', isCurrent ? 'Таймер текущего этапа' : `Таймер шага ${index + 1}`);
  const status = el('span', 'timer-status');
  status.setAttribute('role', 'status');
  let toggle;
  let reset;
  if (isCurrent) {
    const clock = el('div', 'timer-clock');
    const display = el('div');
    display.append(status, time);
    clock.append(cookIcon('timer', 'cook-icon'), display);
    toggle = button('', 'button timer-toggle', { 'data-timer-action': 'toggle' });
    reset = button('Сброс', 'button timer-reset', { 'data-timer-action': 'reset' });
    const actions = el('div', 'timer-actions');
    actions.append(toggle, reset);
    panel.append(clock, actions);
    copy.append(panel);
  } else {
    const link = button('К таймеру →', 'quiet timer-link', { 'data-step': String(index + 1), 'aria-label': `К таймеру шага ${index + 1}. ${steps[index].title}` });
    panel.append(cookIcon('timer', 'cook-icon'), status, time, link);
    top.append(panel);
  }

  function paint() {
    const { phase, time: remaining } = readTimer(timers.get(key), timerSeconds, Date.now());
    if (time.textContent !== remaining) time.textContent = remaining;
    if (panel.dataset.phase !== phase) {
      panel.dataset.phase = phase;
      status.textContent = timerLabels[phase][0];
      if (isCurrent) {
        toggle.textContent = timerLabels[phase][1];
        reset.disabled = phase === 'idle';
        reset.hidden = phase === 'idle';
      }
    }
    if (phase !== 'running') clearInterval(timerInterval);
    return phase;
  }

  refreshTimer = () => {
    clearInterval(timerInterval);
    if (paint() === 'running') timerInterval = setInterval(paint, 250);
  };
  refreshTimer();
}

function changeCookTimer(control) {
  const { recipe, step } = route;
  const seconds = guides[recipe.id][step - 1]?.timerSeconds;
  if (!seconds) return;
  const key = cookKey(route.box, recipe) + ':' + step;
  if (control.dataset.timerAction === 'reset') timers.delete(key);
  else timers.set(key, toggleTimer(timers.get(key), seconds, Date.now()));
  saveCookTimers();
  refreshTimer?.();
  if (control.dataset.timerAction === 'reset') document.querySelector('[data-timer-action="toggle"]').focus();
}

function renderCooking() {
  const recipe = route.recipe;
  const steps = guides[recipe.id];
  const { step } = route;
  const done = step > steps.length;
  const current = steps[step - 1];
  const key = cookKey(route.box, recipe);
  const previous = cookProgress.get(key);
  const reached = Math.max(previous?.reached || 1, step);
  const runId = history.state?.cookRun || previous?.runId || crypto.getRandomValues(new Uint32Array(4)).join('-');
  history.replaceState({ ...history.state, cookRun: runId }, '');
  cookProgress.set(key, { position: step, reached, runId });
  try { sessionStorage.setItem(progressKey, JSON.stringify(Object.fromEntries(cookProgress))); } catch {}
  const copy = el('div', 'cook-copy');
  const top = el('div', 'cook-top');
  const context = el('div', 'cook-context');
  const perch = el('span', 'companion-perch cook-perch');
  perch.setAttribute('aria-hidden', 'true');
  context.append(button('← К рецепту', 'quiet', { 'data-action': 'recipe-overview' }),
    el('p', 'cook-recipe-name', recipe.title), perch);
  top.append(context, renderSteps(steps, step, reached));

  const sheet = el('div', done ? 'cook-sheet cook-finish' : 'cook-sheet cook-table');
  const stageTitle = el('header', 'cook-title');
  stageTitle.append(el('p', 'stage-name', done ? 'Все шаги пройдены' : `Шаг ${step} из ${steps.length}`),
    heading(done ? 'Блюдо готово!' : current.title, 'cook-heading'));
  const actions = el('div', 'cook-actions');
  if (step > 1) actions.append(button(done ? '← К шагам' : '← Назад', 'button secondary', { 'data-action': 'previous-step' }));
  if (done) {
    copy.append(el('p', 'finish-name', recipe.title));
    if (deductions.has(runId)) {
      const receipt = inventoryPersisted ? 'Продукты списаны из корзины.' : 'Продукты списаны. Остатки доступны до обновления страницы.';
      copy.append(el('p', 'finish-receipt', receipt));
    } else if (!missingIngredients(recipe, inventory()).length) {
      const deduct = button('Списать продукты', 'button secondary', { 'data-action': 'deduct-products' });
      copy.append(deduct);
    }
    actions.append(button('К рецептам →', 'button primary', { 'data-view': 'results' }));
    copy.append(actions);
    sheet.append(stageTitle, dishWithBadges(recipe, 'finish-photo'), copy);
  } else {
    stageTitle.append(el('p', 'instruction', current.instruction));
    const photo = button('', 'cook-figure', {
      'data-action': 'zoom-step', 'aria-haspopup': 'dialog', 'aria-label': 'Увеличить фото. ' + current.title,
    });
    const zoom = el('span', 'photo-zoom');
    zoom.append(cookIcon('zoom', 'cook-icon'));
    photo.append(imageTile('step-photo', 'illustration', current.image), zoom);
    const next = steps[step];
    const nextButton = button('', 'button primary next-step', { 'data-action': 'next-step' });
    if (next) nextButton.append(el('span', 'next-kicker', 'Дальше'), el('strong', '', next.action));
    else nextButton.append(el('strong', '', 'Завершить готовку'));
    const arrow = el('span', 'next-arrow', next ? '→' : '✓');
    arrow.setAttribute('aria-hidden', 'true');
    nextButton.append(arrow);
    actions.append(nextButton);
    copy.append(stageTitle, stepSupplies(recipe, current));
    renderCookTimer(steps, step, top, copy);
    copy.append(actions);
    sheet.append(photo, copy);
  }
  byId('cook-stage').replaceChildren(top, sheet);
}

function renderRoute(focus = false, showProducts = false, focusId) {
  if (byId('step-photo-dialog').open) byId('step-photo-dialog').close();
  clearInterval(timerInterval);
  refreshTimer = undefined;
  for (const panel of panels) panel.hidden = panel.dataset.panel !== route.view;
  if (route.view !== 'recipe') byId('recipe-detail').querySelector('.timer-return')?.remove();
  if (route.view !== 'cook') byId('cook-stage').replaceChildren();
  if (route.view === 'home') renderPantry();
  if (route.view === 'results') {
    if (shelfMode) renderBasketTable();
    renderResults();
  }
  if (route.view === 'recipe') renderRecipe();
  if (route.view === 'cook') renderCooking();
  updatePantrySummary();

  const panel = panels.find(node => !node.hidden);
  if (route.view === 'home' && history.state?.focusId === 'hero-recipe') recipeBanner.restore(history.state.bannerRecipe);
  if (!focus) {
    placeCompanion(panel);
    return;
  }
  const anchor = focusId && (byId(focusId) || (route.view === 'results' && byId('matches-heading')));
  const target = anchor || (showProducts ? byId('products-heading') : panel.querySelector('h1'));
  if (!target.matches('button, a[href]')) target.tabIndex = -1;
  target.focus({ preventScroll: true });
  if (anchor || showProducts) target.scrollIntoView({ behavior: 'instant', block: target.matches('.recipe-card, .banner-link') ? 'center' : 'start' });
  else window.scrollTo({ top: 0, behavior: 'instant' });
  placeCompanion(panel);
}

function openBasket() {
  if (Object.values(inventory()).every(quantity => quantity === 0)) {
    if (route.view === 'home') {
      const heading = byId('products-heading');
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ behavior: 'instant' });
    } else {
      navigate('home', { showProducts: true });
    }
    return;
  }
  if (route.view === 'results') {
    byId('results-heading').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }
  filter = 'available';
  navigate('results');
}

function showDishes() {
  filter = 'available';
  const stacked = shelfMode && matchMedia('(max-width: 899px)').matches;
  navigate('results', { focusId: stacked ? 'matches-heading' : undefined });
}

document.addEventListener('click', event => {
  const control = event.target.closest('button, a[data-view], a[data-recipe]');
  if (!control) return;
  if (control.dataset.box && control.dataset.box !== route.box) {
    navigate('home', { box: control.dataset.box, replace: true });
    byId('box-picker').querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
  } else if (control.dataset.shelfFilter) {
    showShelf(control.dataset.shelfFilter);
  } else if (control.dataset.view) {
    event.preventDefault();
    if (control.id === 'pantry-submit' || (route.view === 'cook' && control.dataset.view === 'results')) showDishes();
    else navigate(control.dataset.view, { showProducts: control.classList.contains('back') || control.hash === '#products' });
  } else if (control.dataset.recipe) {
    const banner = control.id === 'hero-recipe';
    if (banner) {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
    }
    const base = recipeById[control.dataset.recipe];
    if (control.id) history.replaceState({ ...history.state, focusId: control.id, bannerRecipe: banner ? base.id : undefined }, '');
    const recipe = portionRecipe(base, Number(control.dataset.servings) || base.servings);
    navigate('recipe', { recipe, from: banner ? 'banner' : route.view });
  } else if (control.dataset.filter) {
    filter = control.dataset.filter;
    renderResults();
  } else if ('amountToggle' in control.dataset) {
    const previous = byId('product-grid').querySelector('[data-amount-toggle][aria-expanded="true"]');
    if (previous) setAmountEditor(previous, false);
    if (previous !== control) setAmountEditor(control, true);
  } else if (control.dataset.basketDelta) {
    const input = control.closest('.basket-amount').querySelector('input');
    const id = input.dataset.basketQuantity;
    const quantity = Math.max(0, inventories[route.box][id].quantity + quantityIncrement(id) * Number(control.dataset.basketDelta));
    if (!Number.isSafeInteger(quantity)) return;
    input.value = quantity;
    updateBasketQuantity(input, quantity);
    byId('basket-feedback').textContent = foods[id].name + ', ' + amount(id, quantity);
  } else if (control.dataset.delta) {
    const row = control.closest('[data-item]');
    const increment = quantityIncrement(row.dataset.item);
    const value = inventories[route.box][row.dataset.item].quantity + increment * Number(control.dataset.delta);
    if (Number.isSafeInteger(value)) setQuantity(row, Math.max(0, value));
  } else if (control.dataset.step && (route.view === 'cook' || route.view === 'recipe')) {
    navigate('cook', { step: Number(control.dataset.step) });
  } else if (control.dataset.timerAction && route.view === 'cook') {
    changeCookTimer(control);
  } else if (control.dataset.action) {
    switch (control.dataset.action) {
      case 'edit-products':
        navigate('home', { showProducts: true });
        break;
      case 'show-dishes':
        showDishes();
        break;
      case 'toggle-product':
        toggleProduct(control);
        break;
      case 'open-basket':
        openBasket();
        break;
      case 'jump-recipes':
        byId('matches-heading').focus({ preventScroll: true });
        byId('matches-heading').scrollIntoView({ block: 'start', behavior: 'instant' });
        break;
      case 'recipe-back':
        if (route.from === 'banner') navigate('home', { focusId: 'hero-recipe', bannerRecipe: route.recipe.id });
        else {
          const { id, variantOf } = route.recipe;
          navigate(route.from, { focusId: route.from === 'home' ? 'featured-' + (variantOf ?? id) : 'result-' + id });
        }
        break;
      case 'zoom-step': {
        const stage = guides[route.recipe.id][route.step - 1];
        byId('photo-scale').setAttribute('aria-pressed', 'false');
        byId('enlarged-step').removeAttribute('tabindex');
        byId('photo-dialog-title').textContent = stage.title;
        byId('photo-instruction').textContent = stage.instruction;
        byId('enlarged-step').replaceChildren(imageTile('step-photo', 'illustration', stage.image));
        byId('step-photo-dialog').showModal();
        break;
      }
      case 'recipe-overview':
        navigate('recipe');
        break;
      case 'start-cooking': {
        const key = cookKey(route.box, route.recipe);
        const position = cookProgress.get(key)?.position;
        const wasFinished = position > guides[route.recipe.id].length;
        if (wasFinished) {
          cookProgress.delete(key);
          for (const [index, stage] of guides[route.recipe.id].entries()) {
            if (stage.timerSeconds) timers.delete(key + ':' + (index + 1));
          }
          saveCookTimers();
        }
        navigate('cook', { step: wasFinished ? 1 : position });
        break;
      }
      case 'deduct-products': {
        const { box, recipe, step } = route;
        if (route.view !== 'cook' || step !== guides[recipe.id].length + 1) break;
        const id = cookProgress.get(cookKey(box, recipe))?.runId;
        if (!id || deductions.has(id) || missingIngredients(recipe, inventory()).length) break;
        for (const [food, used] of recipe.ingredients) {
          const item = inventories[box][food];
          item.quantity -= used;
          item.present = item.quantity > 0;
        }
        deductions.add(id);
        saveInventories();
        renderRoute();
        const receipt = document.querySelector('.finish-receipt');
        receipt.tabIndex = -1;
        receipt.focus({ preventScroll: true });
        break;
      }
      case 'previous-step':
        navigate('cook', { step: route.step - 1 });
        break;
      case 'next-step':
        navigate('cook', { step: route.step + 1 });
        break;
    }
  }
});

byId('product-grid').addEventListener('input', event => {
  const input = event.target;
  if (!('quantity' in input.dataset) || !input.validity.valid || !Number.isSafeInteger(input.valueAsNumber)) return;
  setQuantity(input.closest('[data-item]'), input.valueAsNumber, false);
});

byId('product-grid').addEventListener('change', event => {
  const input = event.target;
  const row = input.closest('[data-item]');
  if (!row) return;
  const item = inventories[route.box][row.dataset.item];
  if ('present' in input.dataset) {
    if (input.checked && item.quantity === 0) item.quantity = quantityIncrement(row.dataset.item);
    item.present = input.checked;
    saveInventories();
    updatePantrySummary();
  }
  updateRow(row, row.dataset.item);
});

byId('product-grid').addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const trigger = event.target.closest('[data-item]')?.querySelector('[data-amount-toggle][aria-expanded="true"]');
  if (!trigger) return;
  event.preventDefault();
  trigger.focus();
  setAmountEditor(trigger, false);
});

byId('about-button').addEventListener('click', () => byId('about-dialog').showModal());
byId('photo-scale').addEventListener('click', event => {
  const toggle = event.currentTarget;
  const zoomed = toggle.getAttribute('aria-pressed') === 'false';
  toggle.setAttribute('aria-pressed', String(zoomed));
  const frame = byId('enlarged-step');
  if (zoomed) frame.tabIndex = 0;
  else frame.removeAttribute('tabindex');
  frame.scrollTo({ left: (frame.scrollWidth - frame.clientWidth) / 2, top: (frame.scrollHeight - frame.clientHeight) / 2, behavior: 'instant' });
});
byId('basket-table').addEventListener('input', event => {
  const input = event.target;
  const id = input.dataset.basketQuantity;
  if (!id || !input.validity.valid || !Number.isSafeInteger(input.valueAsNumber)) return;
  updateBasketQuantity(input, input.valueAsNumber);
});
byId('basket-table').addEventListener('focusout', event => {
  const input = event.target;
  const id = input.dataset.basketQuantity;
  if (id) input.value = inventories[route.box][id].quantity;
});
addEventListener('popstate', () => {
  const previous = route.view;
  route = readRoute();
  const showProducts = shelfMode && route.view === 'home' && (location.hash === '#products' || previous !== 'home');
  renderRoute(true, showProducts, history.state?.focusId);
});
renderRoute();

const pantry = byId('products');
const pantryActionObserver = new IntersectionObserver(([entry]) => {
  pantry.classList.toggle('pantry-in-view', entry.boundingClientRect.bottom <= 0);
});
pantryActionObserver.observe(document.querySelector('.hero-actions'));

