import { foods, boxes, defaultQuantities, recipes } from '../../src/data.mjs';
import { getRecipeMatches, recipeVersions, missingIngredients, portionRecipe } from '../../src/match.mjs';
import { guides, waterMeasure } from '../../src/cooking.mjs';
import { readTimer, toggleTimer } from '../../src/cook-timer.mjs';
import { cookingCompanion } from '../../src/companion.mjs';

const KEY = 'iz-korziny-claude';
const TITLE = document.title;
const STEP_POINTS = 10;
const DISH_POINTS = 50;
const NB = ' ';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const fanDishes = ['pasta-salmon', 'oatmeal-fruit', 'buckwheat-beef'];

const shelves = [
  { id: 'grains', title: 'Крупы и макароны', items: ['buckwheat', 'oats', 'pasta'] },
  { id: 'cans', title: 'Консервы', items: ['beef', 'salmon', 'peas', 'corn'] },
  { id: 'pantry', title: 'Молоко, масло, сухофрукты', items: ['milk', 'oil', 'fruit'] },
];

const stages = [
  ['shelf', 'Полка', '#/'],
  ['basket', 'Корзина', '#/basket'],
  ['cook', 'Готовка', null],
];

const icons = {
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'm5 12 4.5 4.5L19 7',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6 6 18',
  play: 'M8 5v14l11-7L8 5Z',
  pause: 'M8 5v14m8-14v14',
  reset: 'M4 4v6h6M5 15a8 8 0 1 0 2-8.5L4 10',
  pot: 'M4 11h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-5Z M2 12h2 M20 12h2 M5 8h14 M10 8V6h4v2',
  jar: 'M8 3h8v3H8z M7 6h10l1 3v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9l1-3Z M6 12h12',
  bulb: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z',
  basket: 'M3 10h18l-1.8 8.4A2 2 0 0 1 17.2 20H6.8a2 2 0 0 1-2-1.6L3 10Z M7.5 10 12 4l4.5 6 M9 13.5v3 M15 13.5v3',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
  flame: 'M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1 2.5 2 3 0-3-1-5.5.5-8Z',
  heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z M4 21a2 2 0 0 1 2-2h13v2',
  bowl: 'M3 10h18a9 9 0 0 1-18 0Z M9 20h6',
  speaker: 'M4 9.5h3.5L12 6v12l-4.5-3.5H4z M15.5 9a4 4 0 0 1 0 6 M18 6.5a7.5 7.5 0 0 1 0 11',
};

// Small drawings in the theme's palette, used where the owner asked for a lively accent.
const art = {
  pot: `<svg class="spot" viewBox="0 0 120 92" aria-hidden="true"><path class="s-soft" d="M46 26c-5-6 5-9 0-16 M60 24c-5-6 5-9 0-16 M74 26c-5-6 5-9 0-16"/><rect class="k-leaf" x="53" y="29" width="14" height="8" rx="4"/><path class="k-leaf" d="M26 46c0-7 15-10 34-10s34 3 34 10z"/><path class="k-leaf" d="M24 48h72v20a14 14 0 0 1-14 14H38a14 14 0 0 1-14-14z"/><path d="M24 54h-8a5 5 0 0 0 0 10h8 M96 54h8a5 5 0 0 1 0 10h-8 M21 47h78"/><path class="s-light" d="M34 56v12"/></svg>`,
  book: `<svg class="spot" viewBox="0 0 120 92" aria-hidden="true"><path class="k-card" d="M60 24c-12-7-28-8-42-4v56c14-4 30-3 42 4z"/><path class="k-card" d="M60 24c12-7 28-8 42-4v56c-14-4-30-3-42 4z"/><path class="s-soft" d="M26 36c8-2 17-1 26 2 M26 47c8-2 17-1 26 2 M26 58c8-2 17-1 26 2"/><path class="k-accent" d="M68 50h28a14 14 0 0 1-28 0z"/><path class="s-soft" d="M76 43c-3-4 3-6 0-10 M88 43c-3-4 3-6 0-10"/><path class="k-coral" d="M88 19v20l4-4 4 4V20"/><path d="M60 24v60"/></svg>`,
  receipt: `<svg class="spot" viewBox="0 0 96 80" aria-hidden="true"><path class="k-card" d="M28 6h36v66l-6-4-6 4-6-4-6 4-6-4-6 4z"/><path class="s-soft" d="M36 20h20 M36 30h20 M36 40h12"/><circle class="k-mint" cx="66" cy="56" r="12"/><path d="M60 56l4 4 8-8"/></svg>`,
  rating: `<svg class="spot" viewBox="0 0 96 80" aria-hidden="true"><path class="k-sugar" d="M16 8h64a8 8 0 0 1 8 8v32a8 8 0 0 1-8 8H44L28 70V56H16a8 8 0 0 1-8-8V16a8 8 0 0 1 8-8z"/>${[18, 36, 54].map(x => `<path class="k-accent" transform="translate(${x} 20)" d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/>`).join('')}</svg>`,
  fund: `<svg class="spot" viewBox="0 0 96 80" aria-hidden="true"><path class="k-coral" d="M48 56S26 43 26 27a11 11 0 0 1 22-5 11 11 0 0 1 22 5c0 16-22 29-22 29z"/><path class="k-sand" d="M6 54c12-2 22 2 30 10h24c8-8 18-12 30-10v18H6z"/><path d="M36 64h24"/></svg>`,
  week: `<svg class="spot" viewBox="0 0 96 80" aria-hidden="true"><rect class="k-card" x="14" y="12" width="68" height="62" rx="8"/><path class="k-coral" d="M14 20a8 8 0 0 1 8-8h52a8 8 0 0 1 8 8v8H14z"/><path d="M32 6v12 M64 6v12"/><path class="s-dots" d="M28 42h.01 M42 42h.01 M56 42h.01 M70 42h.01 M28 58h.01 M42 58h.01"/><circle class="k-accent" cx="58" cy="58" r="8"/></svg>`,
};

// Reference values per 100 g (tables of food composition); a portion is shown as approximate.
const nutrition = {
  buckwheat: [313, 12.6, 3.3, 57.1], pasta: [337, 10.4, 1.1, 69.7], oats: [352, 12.3, 6.2, 61.8],
  beef: [220, 15, 17, 0], salmon: [136, 20.9, 5.9, 0], peas: [40, 3.1, 0.2, 6.5], corn: [58, 2.2, 0.4, 11.2],
  milk: [52, 2.8, 2.5, 4.7], oil: [899, 0, 99.9, 0], fruit: [240, 4, 0.5, 58],
};
const density = { oil: 0.92, milk: 1.03 };
const daily = [2500, 75, 83, 365];
const benefits = {
  beef: 'белок и железо', salmon: 'белок и омега-3', buckwheat: 'магний и клетчатка', oats: 'клетчатка и сытость надолго',
  peas: 'растительный белок', corn: 'клетчатка', milk: 'кальций', fruit: 'калий', pasta: 'энергия',
};
function nutritionOf(recipe) {
  const total = [0, 0, 0, 0];
  for (const [food, value] of recipe.ingredients) {
    const grams = value * (density[food] || 1) / recipe.servings;
    nutrition[food].forEach((per100, i) => { total[i] += per100 * grams / 100; });
  }
  return total.map(Math.round);
}
const benefitsOf = recipe => recipe.ingredients.filter(([food]) => benefits[food] && food !== 'pasta')
  .map(([food]) => `${foods[food].name.toLowerCase()}: ${benefits[food]}`).join('; ');

// Levels and medals come from the player's own cooking, kept on this device.
const levels = [[0, 'Новичок у плиты'], [100, 'Помощник повара'], [300, 'Домашний повар'], [600, 'Мастер кастрюли'], [1000, 'Шеф района']];
function levelOf(points) {
  const i = levels.findLastIndex(([min]) => points >= min);
  return { n: i + 1, min: levels[i][0], name: levels[i][1], next: levels[i + 1]?.[0], nextName: levels[i + 1]?.[1] };
}
const cookedIds = () => Object.keys(store.cooked).filter(id => store.cooked[id] > 0);
const badges = [
  { id: 'first', title: 'Первое блюдо', hint: 'Любое блюдо', icon: 'pot', test: () => cookedIds().length >= 1 },
  { id: 'three', title: 'Три разных', hint: 'Три рецепта', icon: 'star', test: () => cookedIds().length >= 3 },
  { id: 'salad', title: 'Без плиты', hint: 'Любой салат', icon: 'bowl', test: () => cookedIds().some(id => id.endsWith('salad')) },
  { id: 'porridge', title: 'Утренняя каша', hint: 'Сладкая каша', icon: 'sun', test: () => cookedIds().some(id => id.endsWith('fruit')) },
  { id: 'streak', title: 'Три дня подряд', hint: 'Три дня у плиты', icon: 'flame', test: () => streak() >= 3 },
  { id: 'taster', title: 'Ценитель', hint: 'Оцените три блюда', icon: 'heart', test: () => Object.keys(store.ratings).length >= 3 },
  { id: 'book', title: 'Вся книга', hint: 'Все блюда', icon: 'book', test: () => cookedIds().length >= allVersions.length },
];
function recordBadges(run) {
  for (const badge of badges) if (!store.badges[badge.id] && badge.test()) store.badges[badge.id] = run;
  save();
}
const medal = (badge, earned) => `<svg class="spot medal-art" data-earned="${earned}" viewBox="0 0 64 72" aria-hidden="true"><path class="k-sugar" d="M14 2h13l11 26H25z"/><path class="k-coral" d="M50 2H37L26 28h13z"/><circle class="k-accent" cx="32" cy="46" r="21"/><circle class="s-ring" cx="32" cy="46" r="15"/><path class="medal-icon" transform="translate(22 36) scale(.84)" d="${icons[badge.icon]}"/></svg>`;

// Kitchen things drawn in the same line as the controls, so a cook can find the same thing at home.
const utensils = {
  'кастрюля': ['Кастрюля', 'M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-6Z M2 11h2 M20 11h2'],
  'крышка': ['Кастрюля с крышкой', icons.pot],
  'сито': ['Сито', 'M3 9h12a6 6 0 0 1-12 0Z M15 9h6 M6 12h6 M7.5 14.5h3'],
  'дуршлаг': ['Дуршлаг', 'M4 9h16l-1.6 7.2A3 3 0 0 1 15.5 19h-7a3 3 0 0 1-2.9-2.8L4 9Z M2 9h2 M20 9h2 M9 12.5h.01 M12 12.5h.01 M15 12.5h.01 M10.5 15.5h.01 M13.5 15.5h.01'],
  'ложка': ['Ложка', 'M12 3c1.9 0 3.5 2 3.5 4.5S13.9 12 12 12s-3.5-2-3.5-4.5S10.1 3 12 3Z M12 12v9'],
  'вилка': ['Вилка', 'M8 3v4a4 4 0 0 0 8 0V3 M12 3v8 M12 11v10'],
  'миска': ['Миска', 'M3 10h18a9 9 0 0 1-18 0Z M9 20h6'],
  'тарелка': ['Тарелка', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z'],
  'чашка': ['Чашка', 'M5 8h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V8Z M16 9.5h1.5a2.5 2.5 0 0 1 0 5H16 M5 21h11'],
  'нож': ['Нож', 'M4 20l5-5 M9 15l9.5-10.5c1.5 2 1.5 5-.5 7L12 18Z'],
};

const cheers = ['Отлично!', 'Получается!', 'Так держать!', 'Ещё шаг позади!', 'Здорово!'];

/* ---------- state ---------- */

document.documentElement.classList.add('js');
const store = load();
function load() {
  const empty = { basket: {}, cooked: {}, points: 0, days: [], ratings: {}, badges: {} };
  try { return { ...empty, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return empty; }
}
function save() { localStorage.setItem(KEY, JSON.stringify(store)); }
const session = {
  get: key => localStorage.getItem(`${KEY}:${key}`),
  set: (key, value) => localStorage.setItem(`${KEY}:${key}`, String(value)),
  json: key => { try { return JSON.parse(session.get(key)); } catch { return null; } },
  drop: key => localStorage.removeItem(`${KEY}:${key}`),
  keys: prefix => Object.keys(localStorage).filter(key => key.startsWith(`${KEY}:${prefix}`)).map(key => key.slice(KEY.length + 1)),
};

const inventory = () => Object.fromEntries(Object.entries(store.basket).filter(([, q]) => q > 0));
const basketSize = () => Object.keys(inventory()).length;
const allVersions = recipes.flatMap(recipeVersions);
const version = id => allVersions.find(recipe => recipe.id === id);
const stepOf = id => foods[id].unit === 'мл' ? 50 : 25;
const doneSteps = id => Number(session.get(`step:${id}`)) || 0;
const runOf = id => session.get(`run:${id}`);
const finished = id => Boolean(runOf(id)) && session.get(`completed:${id}`) === runOf(id);

function matches() {
  const order = match => match.available ? 0 : match.overlap ? 1 : 2;
  return getRecipeMatches(recipes, inventory())
    .sort((a, b) => order(a) - order(b) || a.missing.length - b.missing.length);
}
const nearest = list => list.find(match => !match.available && match.overlap);

function activeRecipe(id) {
  const base = version(id);
  if (!base) return null;
  const servings = Number(session.get(`servings:${id}`)) || base.servings;
  return portionRecipe(base, servings);
}

// A new run starts from step one with its own score and fresh timers.
function startRun(id) {
  session.set(`run:${id}`, Date.now());
  session.set(`step:${id}`, 0);
  session.set(`earned:${id}`, 0);
  for (const prefix of [`timer:${id}:`, `timerpick:${id}:`, `checks:${id}:`]) {
    for (const key of session.keys(prefix)) session.drop(key);
  }
}

// A step with a choice of doneness keeps the cook's pick for this run.
function timerSecondsOf(id, number) {
  const step = guides[id][number - 1];
  if (!step.timerOptions) return step.timerSeconds;
  const pick = Number(session.get(`timerpick:${id}:${number}`)) || 0;
  return (step.timerOptions[pick] || step.timerOptions[0]).seconds;
}
const timerLength = step => step.timerOptions
  ? `${step.timerOptions.map(option => Math.round(option.seconds / 60)).join('–')}${NB}мин`
  : minutesOf(step.timerSeconds);

const utensilChip = key => {
  const [label, path] = utensils[key] || [key[0].toUpperCase() + key.slice(1), null];
  return `<li class="tool">${path ? `<svg class="ico tool-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>` : ''}<span>${label}</span></li>`;
};
const equipmentKeys = text => text.split(/,\s*|\s+и\s+/).map(part => part.trim().toLowerCase()).filter(Boolean)
  .map(part => part.includes('крышк') ? 'крышка' : Object.keys(utensils).find(key => part.startsWith(key.slice(0, 5))) || part);

// Tags come from the recipe itself; a rating and a count come from this cook only.
function tagsOf(recipe) {
  const has = food => recipe.ingredients.some(([item]) => item === food);
  const [kcal, protein] = nutritionOf(recipe);
  const tags = [];
  if (kcal >= 400) tags.push('Сытное');
  if (protein >= 20) tags.push('Много белка');
  if (recipe.id.endsWith('salad')) tags.push('Без плиты');
  if (kcal < 200) tags.push('Лёгкое');
  if (has('fruit')) tags.push('Сладкое');
  if (!has('beef') && !has('salmon') && !has('milk')) tags.push('Постное');
  return tags.slice(0, 2);
}
function favouriteId() {
  const rated = Object.entries(store.ratings).filter(([, stars]) => stars >= 4);
  rated.sort(([a, x], [b, y]) => y - x || (store.cooked[b] || 0) - (store.cooked[a] || 0));
  return rated[0]?.[0];
}
const stars = (value, cls = 'stars') => `<span class="${cls}" role="img" aria-label="Ваша оценка: ${value} из 5">${[1, 2, 3, 4, 5].map(n => `<svg class="ico star" data-on="${n <= value}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons.star}"/></svg>`).join('')}</span>`;

/* ---------- helpers ---------- */

const esc = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icon = (name, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
const amount = (id, value) => `${Math.round(value)}${NB}${foods[id].unit}`;
const amountOf = (id, value) => `${amount(id, value)} ${foods[id].genitive}`;
const plural = (n, one, few, many) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};
const portions = n => `${n}${NB}${plural(n, 'порция', 'порции', 'порций')}`;
const dishes = n => `${n}${NB}${plural(n, 'блюдо', 'блюда', 'блюд')}`;
const productsWord = n => `${n}${NB}${plural(n, 'продукт', 'продукта', 'продуктов')}`;
const steps = n => `${n}${NB}${plural(n, 'шаг', 'шага', 'шагов')}`;
const minutesOf = seconds => seconds < 60 ? `${seconds}${NB}с` : `${Math.round(seconds / 60)}${NB}мин`;
const today = () => new Date().toLocaleDateString('sv');

function streak() {
  const days = new Set(store.days);
  let count = 0;
  const day = new Date();
  while (days.has(day.toLocaleDateString('sv'))) { count += 1; day.setDate(day.getDate() - 1); }
  return count;
}

function stageStrip(current) {
  const index = stages.findIndex(([id]) => id === current);
  return `<ol class="stages" aria-label="Этапы игры">${stages.map(([, label, href], i) => {
    const state = i < index ? 'done' : i === index ? 'now' : 'next';
    const inner = `<span class="stage-dot">${i < index ? icon('check') : i + 1}</span><span>${label}</span>`;
    const link = href && i < index ? `<a href="${href}">${inner}</a>` : `<span>${inner}</span>`;
    return `<li class="stage" data-state="${state}" ${i === index ? 'aria-current="step"' : ''}>${link}</li>`;
  }).join('')}</ol>`;
}

function missingText(missing) {
  return 'Не хватает ' + missing.map(item => amountOf(item.id, item.amount)).join(' и ');
}

function factPills(...items) {
  return `<span class="facts-row">${items.filter(Boolean).map(text => `<span class="fact">${text}</span>`).join('')}</span>`;
}

/* ---------- timers that keep running while you move between steps ---------- */

function timerChips(id, current = 0) {
  const list = session.keys(`timer:${id}:`)
    .map(key => Number(key.split(':').at(-1)))
    .filter(n => n !== current && guides[id]?.[n - 1] && timerSecondsOf(id, n))
    .sort((a, b) => a - b);
  if (!list.length) return '';
  return `<div class="timer-chips">${list.map(n => {
    const seconds = timerSecondsOf(id, n);
    const { phase, time } = readTimer(session.json(`timer:${id}:${n}`), seconds, Date.now());
    return `<a class="timer-chip" href="#/cook/${id}/${n}" data-chip="${id}:${n}" data-seconds="${seconds}" data-phase="${phase}"><span>${chipLabel(phase, n)}</span><b>${time}</b></a>`;
  }).join('')}</div>`;
}
const chipLabel = (phase, n) => `${phase === 'finished' ? 'Время вышло' : phase === 'paused' ? 'На паузе' : 'Таймер'}, шаг${NB}${n}`;

/* ---------- screens ---------- */

function shelfScreen() {
  const count = basketSize();
  const list = matches();
  const ready = list.filter(match => match.available).length;
  const near = nearest(list);
  const cooked = Object.keys(store.cooked).length;
  return `
  <section class="hero">
    <div class="wrap">
    ${stageStrip('shelf')}
    <div class="hero-grid">
      <div class="hero-copy">
        <h1>Гречка, тушёнка, горошек: что из&nbsp;них сварить</h1>
        <p class="lead">Отметьте, что есть дома, а&nbsp;мы проведём по&nbsp;рецепту шаг за&nbsp;шагом.</p>
        <div class="hero-actions">
          <button class="btn btn--primary" type="button" data-action="jump" data-target="shelf">${icon('basket')}Собрать продукты</button>
        </div>
        <div class="quick" role="group" aria-labelledby="quick-label">
          <span class="quick-label" id="quick-label">Получили набор?</span>
          ${Object.entries(boxes).map(([id, box]) => `<button class="pill" type="button" data-action="box" data-box="${id}" aria-label="Набор ${box.label.toLowerCase()}">${box.label}</button>`).join('')}
        </div>
      </div>
      <figure class="hero-fan" role="img" aria-label="${fanDishes.map(id => version(id).title).join(', ')}">
        ${fanDishes.map((id, i) => `<span class="fan-card fan-card--${i + 1}"><span class="dish-photo torn" data-dish="${id}"></span></span>`).join('')}
        <span class="sticker">${allVersions.length}&nbsp;блюд из&nbsp;продуктов набора</span>
        <span class="companion-perch hero-perch" aria-hidden="true"></span>
      </figure>
    </div>
    </div>
  </section>
  <section class="store" id="shelf" aria-labelledby="shelf-title">
    <div class="wrap store-grid">
      <div class="store-main">
        <span class="companion-perch shelf-perch" aria-hidden="true"></span>
        ${resumeCard('resume--strip')}
        <h2 id="shelf-title">Что есть дома?</h2>
        <p class="section-note">Нажмите на&nbsp;продукт, и&nbsp;он ляжет в&nbsp;корзину.</p>
        ${shelves.map(shelfRow).join('')}
      </div>
      ${cartAside(count, ready, near)}
    </div>
  </section>
  <section class="book-teaser" aria-labelledby="book-title">
    <div class="wrap">
      <div class="section-head">
        <div>
          <h2 id="book-title">Кулинарная книга</h2>
          <p class="section-note">Приготовлено ${cooked} из&nbsp;${allVersions.length}. Нажмите на&nbsp;блюдо, чтобы открыть рецепт.</p>
        </div>
        <span class="section-art">${art.book}</span>
      </div>
      <ul class="book">${allVersions.map(bookItem).join('')}</ul>
    </div>
  </section>
  ${kitchenSection()}
  ${futureSection()}
  <div class="dock shelf-dock" ${count ? '' : 'hidden'}>
    <div class="dock-inner">
      <p><b>${productsWord(count)}</b> в&nbsp;корзине<br><span>${ready ? `можно приготовить ${dishes(ready)}` : near ? `почти получается: «${esc(near.recipe.title)}»` : 'добавьте ещё продуктов'}</span></p>
      <a class="btn btn--primary" href="#/basket">${icon('basket')}В корзину</a>
    </div>
  </div>`;
}

// Runs left halfway wait for the cook by the basket, even after the tab was closed.
function resumeCard(cls) {
  const list = allVersions.filter(recipe => runOf(recipe.id) && !finished(recipe.id) && guides[recipe.id])
    .sort((a, b) => Number(runOf(b.id)) - Number(runOf(a.id))).slice(0, 2);
  if (!list.length) return '';
  return `<div class="resume ${cls}">
    <h3 class="resume-title">Не доготовили</h3>
    <ul class="resume-list">${list.map(recipe => {
      const done = Math.min(doneSteps(recipe.id), guides[recipe.id].length - 1);
      const total = guides[recipe.id].length;
      return `<li><a class="resume-item" href="#/cook/${recipe.id}/${done + 1}" data-action="start" data-id="${recipe.id}">
        <span class="resume-photo"><span class="dish-photo" data-dish="${recipe.id}"></span></span>
        <span class="resume-text"><b>${esc(recipe.title)}</b><span>Шаг ${done + 1} из&nbsp;${total}</span><span class="resume-bar"><span style="--p: ${Math.round(done / total * 100)}%"></span></span></span>
        <span class="resume-go">${icon('play')}<span class="visually-hidden">Продолжить</span></span>
      </a></li>`;
    }).join('')}</ul>
  </div>`;
}

function kitchenSection() {
  const level = levelOf(store.points);
  const share = level.next ? Math.round((store.points - level.min) / (level.next - level.min) * 100) : 100;
  const cooks = Object.values(store.cooked).reduce((sum, n) => sum + n, 0);
  const days = streak();
  const earned = badges.filter(badge => badge.test()).length;
  return `<section class="kitchen" id="kitchen" aria-labelledby="kitchen-title">
    <div class="wrap">
      <h2 id="kitchen-title">Ваша кухня</h2>
      <p class="section-note">Очки, уровень и&nbsp;награды за&nbsp;то, что вы приготовили. Хранятся на&nbsp;этом устройстве.</p>
      <div class="kitchen-grid">
        <div class="level-card">
          <span class="level-n">Уровень ${level.n}</span>
          <p class="level-name">${level.name}</p>
          <span class="level-bar" role="progressbar" aria-label="${level.next ? `До уровня «${level.nextName}»` : 'Высший уровень'}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${share}"><span style="--p: ${share}%"></span></span>
          <p class="level-next">${level.next ? `До следующего уровня ${level.next - store.points}${NB}${plural(level.next - store.points, 'очко', 'очка', 'очков')}` : 'Это высший уровень'}</p>
          <ul class="kitchen-stats">
            <li><b>${store.points}</b><span>${plural(store.points, 'очко', 'очка', 'очков')}</span></li>
            <li><b>${cooks}</b><span>${plural(cooks, 'готовка', 'готовки', 'готовок')}</span></li>
            <li><b>${days}</b><span>${plural(days, 'день', 'дня', 'дней')} подряд</span></li>
          </ul>
        </div>
        <div class="medals-box">
          <h3 class="medals-title">Награды <span>${earned} из&nbsp;${badges.length}</span></h3>
          <ul class="medals">${badges.map(badge => {
            const got = badge.test();
            return `<li class="medal-item" data-earned="${got}">${medal(badge, got)}<b>${badge.title}</b><span>${got ? 'Получена' : badge.hint}</span></li>`;
          }).join('')}</ul>
        </div>
      </div>
    </div>
  </section>`;
}

// What the prototype could grow into; nothing here works yet, and the section says so.
function futureSection() {
  const ideas = [
    ['receipt', 'Набор по чеку', 'Сканируете чек или код на&nbsp;коробке, и&nbsp;продукты сами встают на&nbsp;полку.'],
    ['rating', 'Оценки всех, кто готовил', 'Рейтинг блюд и&nbsp;советы семей, которые готовили из&nbsp;того&nbsp;же набора.'],
    ['fund', 'Подсказка для фонда', 'Фонд видит, из&nbsp;каких продуктов выходит больше блюд, и&nbsp;собирает наборы под рецепты.'],
    ['week', 'Меню на&nbsp;неделю', 'Набор раскладывается на&nbsp;семь дней, а&nbsp;картошка напоминает, что пора готовить.'],
  ];
  return `<section class="future" aria-labelledby="future-title">
    <div class="wrap">
      <h2 id="future-title">Во что может вырасти</h2>
      <p class="section-note">Этого в&nbsp;прототипе пока нет. Так сервис может развиваться вместе с&nbsp;X5 и&nbsp;фондом «Выручаем».</p>
      <ul class="ideas">${ideas.map(([key, title, text]) => `<li class="idea"><span class="idea-art">${art[key]}</span><span class="idea-soon">Скоро</span><h3>${title}</h3><p>${text}</p></li>`).join('')}</ul>
    </div>
  </section>`;
}

function shelfRow(shelf) {
  return `
  <div class="shelf" id="shelf-${shelf.id}">
    <h3>${shelf.title}</h3>
    <ul class="shelf-row">
      ${shelf.items.map(id => {
        const inBasket = store.basket[id] > 0;
        return `<li>
          <button class="tile" type="button" data-action="toggle" data-food="${id}" aria-pressed="${inBasket}">
            <span class="product-photo" data-food="${id}"></span>
            <span class="tile-name">${foods[id].name}</span>
            <span class="tile-qty">${inBasket ? amount(id, store.basket[id]) : 'положить'}</span>
            <span class="tile-knob">${icon(inBasket ? 'check' : 'plus')}</span>
          </button>
        </li>`;
      }).join('')}
    </ul>
  </div>`;
}

// On a wide screen the basket stands beside the shelf, as a cart does in a shop.
function cartAside(count, ready, near) {
  if (!count) {
    return `<div class="cart-col">${resumeCard('resume--aside')}<aside class="cart" aria-labelledby="cart-title"><span class="cart-art">${art.pot}</span><h3 id="cart-title">Ваша корзина</h3><p class="section-note">Пока пусто. Нажмите на&nbsp;продукт на&nbsp;полке.</p></aside></div>`;
  }
  return `<div class="cart-col">${resumeCard('resume--aside')}<aside class="cart" aria-labelledby="cart-title">
    <span class="cart-art">${art.pot}</span>
    <h3 id="cart-title">Ваша корзина</h3>
    <ul class="cart-items">${Object.keys(inventory()).map(food => `<li><span class="product-photo small" data-food="${food}" role="img" aria-label="${foods[food].name}"></span></li>`).join('')}</ul>
    <div class="figure-field cart-figure" data-empty="${ready ? 'no' : 'yes'}">
      <span class="figure">${ready}</span>
      <span class="figure-label">${ready ? `${plural(ready, 'блюдо', 'блюда', 'блюд')} можно приготовить` : 'блюд пока не&nbsp;выходит'}</span>
    </div>
    ${near ? `<p class="cart-hint">Почти получается «${esc(near.recipe.title)}». ${esc(missingText(near.missing))}.</p>` : ''}
    <a class="btn btn--primary" href="#/basket">${icon('basket')}В корзину</a>
  </aside></div>`;
}

function bookItem(recipe) {
  const times = store.cooked[recipe.id] || 0;
  const rating = store.ratings[recipe.id] || 0;
  return `<li><a class="book-item" href="#/recipe/${recipe.id}" data-action="pick" data-id="${recipe.id}" data-servings="${recipe.servings}">
    <span class="book-photo"><span class="dish-photo" data-dish="${recipe.id}"></span>${times ? `<span class="book-stamp">${times > 1 ? `готовили ×${times}` : 'готовили'}</span>` : ''}${favouriteId() === recipe.id ? '<span class="book-fav">Любимое</span>' : ''}</span>
    <span class="book-title">${esc(recipe.title)}</span>
    <span class="book-tags"><span class="book-tag book-tag--time">${recipe.minutes}${NB}мин</span>${tagsOf(recipe).map(tag => `<span class="book-tag">${tag}</span>`).join('')}</span>
    ${rating ? stars(rating) : ''}
  </a></li>`;
}

function basketScreen() {
  const items = Object.entries(store.basket);
  if (!items.length) {
    return `<section class="page"><div class="wrap narrow">
      ${stageStrip('basket')}
      <h1>Корзина пуста</h1>
      <p class="lead">Положите в&nbsp;корзину то, что есть дома, и&nbsp;мы подскажем, что из&nbsp;этого приготовить.</p>
      <div class="hero-actions"><a class="btn btn--primary" href="#/">К полке</a></div>
    </div></section>`;
  }
  const list = matches();
  const ready = list.filter(match => match.available);
  const near = list.filter(match => !match.available && match.overlap);
  return `
  <section class="page">
    <div class="wrap">
      ${stageStrip('basket')}
      <div class="split">
        <div class="basket-col">
          <h1>Корзина</h1>
          <p class="section-note">Сколько продуктов есть? Блюда пересчитаются сразу.</p>
          <ul class="lines">
            ${items.map(([id, value]) => `
            <li class="line" data-empty="${value > 0 ? 'no' : 'yes'}">
              <span class="product-photo small" data-food="${id}"></span>
              <span class="line-name">${foods[id].name}${value > 0 ? '' : '<small>нет дома</small>'}</span>
              <span class="stepper">
                <button type="button" data-action="dec" data-food="${id}" aria-label="Меньше ${foods[id].genitive}" ${value > 0 ? '' : 'disabled'}>${icon('minus')}</button>
                <label class="qty"><input type="number" inputmode="numeric" min="0" step="${stepOf(id)}" value="${Math.round(value)}" data-qty="${id}" aria-label="Сколько ${foods[id].genitive}, ${foods[id].unit}"><small>${foods[id].unit}</small></label>
                <button type="button" data-action="inc" data-food="${id}" aria-label="Больше ${foods[id].genitive}">${icon('plus')}</button>
              </span>
            </li>`).join('')}
          </ul>
          <a class="text-link" href="#/">Добавить с полки</a>
        </div>
        <div class="dishes-col" id="dishes">
          <span class="companion-perch results-perch" aria-hidden="true"></span>
          <div class="figure-field" data-empty="${ready.length ? 'no' : 'yes'}">
            <span class="figure">${ready.length}</span>
            <span class="figure-label">${ready.length ? `${plural(ready.length, 'блюдо', 'блюда', 'блюд')} можно приготовить без&nbsp;докупки` : 'блюд пока не&nbsp;выходит. Ниже видно, чего не&nbsp;хватает.'}</span>
          </div>
          ${ready.length ? `<h2 class="list-title">Выберите блюдо</h2><ul class="cards">${ready.map(card).join('')}</ul>` : ''}
          ${near.length ? `<h2 class="list-title">Почти получается</h2><ul class="cards">${near.slice(0, 3).map(card).join('')}</ul>` : ''}
        </div>
      </div>
    </div>
  </section>
  <div class="dock basket-dock">
    <div class="dock-inner">
      <p><b>${ready.length ? dishes(ready.length) : 'Блюд пока нет'}</b><br><span>${ready.length ? 'можно приготовить' : 'посмотрите, чего не&nbsp;хватает'}</span></p>
      <button class="btn btn--primary" type="button" data-action="jump" data-target="dishes">К блюдам</button>
    </div>
  </div>`;
}

function card(match) {
  const { recipe, missing, available } = match;
  const status = available ? `<span class="status ok">Всё есть</span>` : `<span class="status miss">${esc(missingText(missing))}</span>`;
  return `<li><a class="card" href="#/recipe/${recipe.id}" data-action="pick" data-id="${recipe.id}" data-servings="${recipe.servings}">
    <span class="card-photo"><span class="dish-photo torn-soft" data-dish="${recipe.id}"></span></span>
    <span class="card-body">
      <span class="card-title">${esc(recipe.title)}</span>
      ${factPills(`${recipe.minutes}${NB}мин`, portions(recipe.servings), steps(guides[recipe.id].length))}
      ${status}
    </span>
  </a></li>`;
}

function recipeScreen(id) {
  const recipe = activeRecipe(id);
  if (!recipe) return notFound();
  const guide = guides[id];
  const missing = missingIngredients(recipe, inventory());
  const done = doneSteps(id);
  const complete = done >= guide.length;
  const resume = done > 0 && !complete;
  const startLabel = resume ? 'Продолжить' : complete ? 'Приготовить ещё раз' : 'Начать готовить';
  return `
  <section class="page">
    <div class="wrap">
      ${stageStrip('cook')}
      <a class="text-link" href="#/basket">К списку блюд</a>
      <div class="split recipe">
        <figure class="sheet recipe-photo"><span class="dish-photo torn" data-dish="${id}" role="img" aria-label="${esc(recipe.title)}"></span></figure>
        ${nutritionCard(recipe)}
        <div class="recipe-text">
          <h1>${esc(recipe.title)}</h1>
          <p class="lead">${esc(recipe.summary)}</p>
          ${factPills(`${recipe.minutes}${NB}мин`, portions(recipe.servings), steps(guide.length))}
          ${timerChips(id)}
          <h2 class="list-title">Что понадобится</h2>
          <ul class="need">
            ${recipe.ingredients.map(([food, value]) => {
              const lack = missing.find(item => item.id === food);
              return `<li data-lack="${lack ? 'yes' : 'no'}"><span class="product-photo small" data-food="${food}"></span><span>${foods[food].name}${lack ? `<small>не хватает ${amount(food, lack.amount)}</small>` : ''}</span><b>${amount(food, value)}</b></li>`;
            }).join('')}
          </ul>
          <div class="kit">
            <h3 class="kit-title">${icon('pot')}Посуда</h3>
            <ul class="tools">${equipmentKeys(recipe.equipment).map(utensilChip).join('')}</ul>
          </div>
          <div class="kit">
            <h3 class="kit-title">${icon('jar')}Из домашних запасов</h3>
            <p>${esc(pantryOf(recipe))}</p>
          </div>
        </div>
      </div>
      <div class="path-head"><h2 class="path-title">Путь к блюду</h2><span class="companion-perch recipe-perch" aria-hidden="true"></span></div>
      <ol class="path" data-path>
        ${guide.map((step, i) => {
          const state = i < done ? 'done' : i === done ? 'now' : 'next';
          const text = `<span class="node-text"><span class="node-label">${esc(step.action)}</span>${step.timerSeconds ? `<span class="node-tag">${timerLength(step)}</span>` : ''}</span>`;
          const coin = `<span class="coin">${i < done ? icon('check') : i + 1}${state === 'now' ? '<span class="node-here">Вы здесь</span>' : ''}</span>`;
          const href = `#/cook/${id}/${i + 1}`;
          const inner = state === 'done' ? `<a class="node-link" href="${href}" aria-label="Шаг ${i + 1}, пройден: ${esc(step.action)}">${coin}${text}</a>`
            : state === 'now' ? `<a class="node-link" href="${href}" data-action="start" data-id="${id}">${coin}${text}</a>`
            : `${coin}${text}`;
          return `<li class="node" data-state="${state}">${inner}</li>`;
        }).join('')}
        <li class="node finish" data-state="${complete ? 'done' : 'next'}">
          <span class="coin coin--dish"><span class="dish-photo" data-dish="${id}"></span></span>
          <span class="node-text"><span class="node-label">Блюдо готово</span><span class="node-tag">+${DISH_POINTS} очков</span></span>
        </li>
      </ol>
    </div>
  </section>
  <div class="dock">
    <div class="dock-inner">
      <p>За блюдо<br><b>+${guide.length * STEP_POINTS + DISH_POINTS} очков</b></p>
      <a class="btn btn--primary" href="#/cook/${id}/${resume ? done + 1 : 1}" data-action="start" data-id="${id}">${icon(complete ? 'reset' : 'play')}${startLabel}</a>
    </div>
  </div>`;
}

function nutritionCard(recipe) {
  const values = nutritionOf(recipe);
  const share = i => Math.round(values[i] / daily[i] * 100);
  const gives = benefitsOf(recipe);
  return `<section class="nutri" aria-labelledby="nutri-title">
    <h2 class="nutri-title" id="nutri-title">На порцию, примерно</h2>
    <div class="nutri-row">
      <p class="nutri-kcal"><b>${values[0]}</b><span>ккал, ${share(0)}% дневной нормы</span></p>
      <dl class="nutri-macros">${[['Белки', 1], ['Жиры', 2], ['Углеводы', 3]].map(([label, i]) => `<div><dt>${label}</dt><dd>${values[i]}${NB}г<small>${share(i)}%</small></dd><span class="nutri-bar" aria-hidden="true"><span style="--p: ${Math.min(100, share(i))}%"></span></span></div>`).join('')}</dl>
    </div>
    ${gives ? `<p class="nutri-gives"><b>Что даёт.</b> ${esc(gives[0].toUpperCase() + gives.slice(1))}.</p>` : ''}
    <p class="nutri-note">По таблицам состава продуктов, на&nbsp;упаковке цифры могут отличаться. Норма взрослого: 2500&nbsp;ккал, белки 75&nbsp;г, жиры 83&nbsp;г, углеводы 365&nbsp;г.</p>
  </section>`;
}

function pantryOf(recipe) {
  const pantry = recipe.pantry || 'Соль по вкусу';
  if (!recipe.waterPerServing) return pantry;
  return `${waterMeasure(recipe)}, ${pantry[0].toLowerCase()}${pantry.slice(1)}`;
}

function stepScreen(id, number) {
  const recipe = activeRecipe(id);
  const guide = guides[id];
  if (!recipe || !guide || number < 1 || number > guide.length) return notFound();
  const step = guide[number - 1];
  const measure = typeof step.measure === 'function' ? step.measure(recipe) : step.measure;
  const take = step.ingredients
    .map(food => recipe.ingredients.find(([item]) => item === food))
    .filter(Boolean);
  const last = number === guide.length;
  const done = doneSteps(id);
  return `
  <section class="cook">
    <div class="wrap narrow">
      <div class="progress-row">
        <a class="icon-btn" href="#/recipe/${id}" aria-label="Выйти к рецепту">${icon('close')}</a>
        <div class="progress" role="progressbar" aria-label="Пройдено шагов" aria-valuemin="0" aria-valuemax="${guide.length}" aria-valuenow="${Math.min(done, guide.length)}">
          ${guide.map((_, i) => `<span data-state="${i < done ? 'done' : i === number - 1 ? 'now' : 'next'}"></span>`).join('')}
        </div>
        <span class="points"><b>${store.points}</b> очков</span>
      </div>
      ${timerChips(id, number)}
      <div class="step-head"><p class="step-count">Шаг ${number} из&nbsp;${guide.length}. ${esc(recipe.title)}</p><span class="companion-perch cook-perch" aria-hidden="true"></span></div>
      <h1>${esc(step.title)}</h1>
      ${'speechSynthesis' in window ? `<button class="listen" type="button" data-action="speak">${icon('speaker')}Прочитать вслух</button>` : ''}
      <div class="step-grid">
        <div class="step-text">
          ${instructionBlock(id, number, step)}
          ${take.length ? `<div class="take"><span class="take-label">Возьмите</span><ul>${take.map(([food, value]) => `<li><span class="product-photo small" data-food="${food}"></span>${amountOf(food, value)}</li>`).join('')}</ul></div>` : ''}
          ${measure && step.hint !== 'Посуда' ? `<div class="take"><span class="take-label">${esc(step.hint || 'Важно')}</span><p class="measure">${esc(measure)}</p></div>` : ''}
          ${step.tools?.length ? `<div class="take"><span class="take-label">Понадобится</span><ul class="tools">${step.tools.map(utensilChip).join('')}</ul></div>` : ''}
          ${step.timerSeconds ? timerBlock(id, number, timerSecondsOf(id, number)) : ''}
          ${step.tip ? `<div class="tip">${icon('bulb')}<p><b>Совет.</b> ${esc(step.tip)}</p></div>` : ''}
        </div>
        <figure class="step-figure"><span class="sheet"><span class="step-photo torn" data-illustration="${step.image}" role="img" aria-label="${esc(step.title)}"></span></span></figure>
      </div>
    </div>
  </section>
  <div class="dock cook-dock">
    <div class="dock-inner">
      ${number > 1 ? `<a class="btn btn--card btn--square" href="#/cook/${id}/${number - 1}" aria-label="Предыдущий шаг">${icon('back')}</a>` : ''}
      <button class="btn btn--primary btn--wide" type="button" data-action="done-step" data-id="${id}" data-step="${number}">${icon('check')}${last ? 'Готово, к столу' : 'Сделано'}</button>
    </div>
  </div>`;
}

// Several actions in one instruction become a list the cook can tick off.
function instructionBlock(id, number, step) {
  const parts = step.instruction.split(/(?<=[.!?])\s+(?=[А-ЯЁ])/);
  if (parts.length < 2) return `<p class="instruction">${esc(step.instruction)}</p>`;
  const ticked = new Set(session.json(`checks:${id}:${number}`) || []);
  return `<ul class="checklist" aria-label="Что сделать">${parts.map((text, i) => `<li><button class="check" type="button" data-action="check" data-id="${id}" data-step="${number}" data-i="${i}" aria-pressed="${ticked.has(i)}"><span class="check-box">${ticked.has(i) ? icon('check') : ''}</span><span>${esc(text)}</span></button></li>`).join('')}</ul>`;
}

function timerBlock(id, number, seconds) {
  const state = session.json(`timer:${id}:${number}`);
  const { phase, time } = readTimer(state, seconds, Date.now());
  const options = guides[id][number - 1].timerOptions;
  const pick = Number(session.get(`timerpick:${id}:${number}`)) || 0;
  const label = phase === 'running' ? 'Пауза' : phase === 'paused' ? 'Продолжить' : phase === 'finished' ? 'Ещё раз' : 'Запустить';
  return `<div class="timer" data-phase="${phase}" data-timer="${id}:${number}" data-seconds="${seconds}">
    <span class="take-label">${phase === 'finished' ? 'Время вышло, проверьте' : 'Таймер'}</span>
    ${options && !state ? `<span class="timer-pick" role="group" aria-label="Какими сделать">${options.map((option, i) => `<button class="pick" type="button" data-action="timer-pick" data-i="${i}" aria-pressed="${i === pick}">${option.label}, ${minutesOf(option.seconds)}</button>`).join('')}</span>` : ''}
    ${options && state ? `<span class="timer-chosen">${options[pick].label}</span>` : ''}
    <output class="timer-time" aria-live="off">${time}</output>
    <span class="timer-buttons">
      <button class="btn btn--card btn--small" type="button" data-action="timer">${icon(phase === 'running' ? 'pause' : 'play')}<span>${label}</span></button>
      ${state ? `<button class="icon-btn" type="button" data-action="timer-reset" aria-label="Сбросить таймер">${icon('reset')}</button>` : ''}
    </span>
  </div>`;
}

// The finish screen only shows the score; the points were given by the last «Сделано».
function finishScreen(id) {
  const recipe = activeRecipe(id);
  if (!recipe) return notFound();
  const run = runOf(id);
  const earned = Number(session.get(`earned:${id}`)) || 0;
  const deducted = session.get(`deducted:${id}`) === run;
  const opened = Object.keys(store.cooked).length;
  const days = streak();
  const fresh = badges.filter(badge => store.badges[badge.id] === run);
  const level = levelOf(store.points);
  const levelUp = levelOf(store.points - earned).n < level.n;
  return `
  <section class="page finish">
    <div class="wrap narrow">
      <figure class="medal sheet">
        <span class="dish-photo torn" data-dish="${id}" role="img" aria-label="${esc(recipe.title)}"></span>
        <span class="sticker sticker--loud">+${earned} очков</span>
        <span class="companion-perch finish-perch" aria-hidden="true"></span>
      </figure>
      <h1>Блюдо готово!</h1>
      <p class="lead">${esc(recipe.title)}, ${portions(recipe.servings)}. Приятного аппетита.</p>
      <ul class="figure-field rewards" aria-label="Награды">
        <li><span class="figure">${store.points}</span><span class="figure-label">очков всего</span></li>
        <li><span class="figure">${opened}/${allVersions.length}</span><span class="figure-label">блюд в&nbsp;книге</span></li>
        <li><span class="figure">${days}</span><span class="figure-label">${plural(days, 'день', 'дня', 'дней')} подряд у&nbsp;плиты</span></li>
      </ul>
      ${fresh.length || levelUp ? `<div class="unlocks">
        ${levelUp ? `<p class="unlock-level">Новый уровень: «${level.name}»</p>` : ''}
        ${fresh.length ? `<ul class="unlock-list" aria-label="Новые награды">${fresh.map(badge => `<li>${medal(badge, true)}<span><small>Новая награда</small><b>${badge.title}</b></span></li>`).join('')}</ul>` : ''}
      </div>` : ''}
      <div class="rate" role="group" aria-labelledby="rate-title">
        <span class="rate-title" id="rate-title">${store.ratings[id] ? 'Ваша оценка' : 'Как вам блюдо?'}</span>
        <span class="rate-stars">${[1, 2, 3, 4, 5].map(n => `<button class="rate-star" type="button" data-action="rate" data-id="${id}" data-n="${n}" aria-label="${n} из 5" aria-pressed="${(store.ratings[id] || 0) >= n}"><svg class="ico star" data-on="${(store.ratings[id] || 0) >= n}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons.star}"/></svg></button>`).join('')}</span>
      </div>
      <div class="finish-actions">
        <button class="btn btn--primary" type="button" data-action="deduct" data-id="${id}" ${deducted ? 'disabled' : ''}>${deducted ? 'Списано из корзины' : 'Списать продукты из корзины'}</button>
        ${deducted ? `<p class="finish-note">${esc(session.get(`deductedText:${id}`) || '')}</p>` : ''}
        <a class="btn btn--card" href="#/basket">Выбрать другое блюдо</a>
        <a class="text-link" href="#/" data-action="to-book">Открыть кулинарную книгу</a>
      </div>
    </div>
  </section>`;
}

function notFound() {
  return `<section class="page"><div class="wrap narrow"><h1>Такой страницы нет</h1><div class="hero-actions"><a class="btn btn--primary" href="#/">К полке</a></div></div></section>`;
}

/* ---------- the path between steps, drawn as a kraft ribbon ---------- */

function drawTrail() {
  const path = document.querySelector('[data-path]');
  if (!path) return;
  path.querySelector('.trail')?.remove();
  const box = path.getBoundingClientRect();
  const points = [...path.querySelectorAll('.coin')].map(coin => {
    const r = coin.getBoundingClientRect();
    return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top];
  });
  if (points.length < 2) return;
  const f = n => n.toFixed(1);
  const curve = list => list.map(([x, y], i) => {
    if (!i) return `M${f(x)} ${f(y)}`;
    const [px, py] = list[i - 1];
    return Math.abs(x - px) > Math.abs(y - py)
      ? `C${f((px + x) / 2)} ${f(py)} ${f((px + x) / 2)} ${f(y)} ${f(x)} ${f(y)}`
      : `C${f(px)} ${f((py + y) / 2)} ${f(x)} ${f((py + y) / 2)} ${f(x)} ${f(y)}`;
  }).join(' ');
  const reached = path.querySelectorAll('.node[data-state="done"]').length + 1;
  const all = curve(points);
  const walked = reached > 1 ? curve(points.slice(0, Math.min(reached, points.length))) : '';
  path.insertAdjacentHTML('afterbegin', `<svg class="trail" width="${f(box.width)}" height="${f(box.height)}" viewBox="0 0 ${f(box.width)} ${f(box.height)}" aria-hidden="true">
    <path class="trail-base" d="${all}"/><path class="trail-dots" d="${all}"/>${walked ? `<path class="trail-done" d="${walked}"/>` : ''}
  </svg>`);
}

/* ---------- router ---------- */

let tick;
let pendingJump = null;
const companion = cookingCompanion();
const readyIds = () => new Set(matches().filter(match => match.available).map(match => match.recipe.id));

// The potato notices a dish that has just become possible; it never invents one.
function noticeNewDish(before) {
  const fresh = matches().find(match => match.available && !before.has(match.recipe.id));
  if (!fresh) return false;
  companion.react('wave');
  companion.say(`Теперь можно приготовить «${fresh.recipe.title}»`);
  return true;
}
const routeOf = () => location.hash.replace(/^#\/?/, '').split('/');

function render() {
  clearInterval(tick);
  const [route, id, step] = routeOf();
  // A finish screen exists only for a run that reached its last step.
  if (route === 'done' && version(id) && !finished(id)) {
    history.replaceState(null, '', `#/recipe/${id}`);
    return render();
  }
  const main = document.getElementById('main');
  const screens = {
    '': shelfScreen,
    basket: basketScreen,
    recipe: () => recipeScreen(id),
    cook: () => stepScreen(id, Number(step)),
    done: () => finishScreen(id),
  };
  document.title = TITLE;
  const name = route || 'shelf';
  let screen = main.querySelector(':scope > .screen');
  if (!screen || screen.dataset.route !== name) {
    screen = document.createElement('div');
    screen.className = 'screen';
    screen.dataset.route = name;
    if (name === 'cook') screen.dataset.panel = 'cook';
    main.replaceChildren(screen);
  }
  screen.innerHTML = (screens[route] || notFound)();
  main.dataset.screen = name;
  main.querySelector('h1')?.setAttribute('tabindex', '-1');
  document.getElementById('basket-count').textContent = basketSize();
  const score = document.getElementById('score-link');
  score.hidden = !store.points;
  score.querySelector('b').textContent = store.points;
  if (main.querySelector('.timer, .timer-chip')) tick = setInterval(updateTimers, 250);
  if (route === 'recipe') requestAnimationFrame(drawTrail);
  requestAnimationFrame(() => companion(screen));
}

function navigate(hash) {
  if (location.hash === hash) { render(); afterRoute(); } else location.hash = hash;
}

function afterRoute() {
  const jump = pendingJump && document.getElementById(pendingJump);
  pendingJump = null;
  if (jump) jump.scrollIntoView({ behavior: 'instant', block: 'start' });
  else scrollTo({ top: 0, behavior: 'instant' });
  document.querySelector('main h1')?.focus({ preventScroll: true });
}

function rerender() {
  const y = scrollY;
  const active = document.activeElement;
  const key = active?.dataset?.food && `[data-action="${active.dataset.action}"][data-food="${active.dataset.food}"]`;
  const rows = [...document.querySelectorAll('.shelf')].map(shelf => [shelf.id, shelf.querySelector('.shelf-row').scrollLeft]);
  render();
  for (const [shelfId, left] of rows) {
    const row = document.querySelector(`#${shelfId} .shelf-row`);
    if (row) row.scrollLeft = left;
  }
  scrollTo({ top: y, behavior: 'instant' });
  if (key) document.querySelector(key)?.focus({ preventScroll: true });
}

function updateTimers() {
  const box = document.querySelector('.timer');
  if (box) {
    const [id, number] = box.dataset.timer.split(':');
    const { phase, time } = readTimer(session.json(`timer:${id}:${number}`), Number(box.dataset.seconds), Date.now());
    box.querySelector('.timer-time').textContent = time;
    if (phase !== box.dataset.phase) {
      const rang = phase === 'finished' && box.dataset.phase === 'running';
      rerender();
      if (rang) alarm(guides[id][number - 1].title);
      return;
    }
  }
  for (const chip of document.querySelectorAll('.timer-chip')) {
    const [id, number] = chip.dataset.chip.split(':');
    const { phase, time } = readTimer(session.json(`timer:${id}:${number}`), Number(chip.dataset.seconds), Date.now());
    chip.querySelector('b').textContent = time;
    if (phase === chip.dataset.phase) continue;
    if (phase === 'finished' && chip.dataset.phase === 'running') alarm(`шаг ${number}`);
    chip.dataset.phase = phase;
    chip.querySelector('span').textContent = chipLabel(phase, number);
  }
}

function alarm(what) {
  navigator.vibrate?.([300, 120, 300]);
  companion.react('wave');
  companion.say('Время вышло, проверьте');
  document.title = `Время вышло: ${what}`;
  cheer('Время вышло, проверьте', 0);
}

function cheer(text, points) {
  const el = document.getElementById('cheer');
  el.innerHTML = `<span class="sticker sticker--cheer"><b>${text}</b>${points ? ` +${points} очков` : ''}</span>`;
  el.dataset.show = 'yes';
  clearTimeout(cheer.timer);
  cheer.timer = setTimeout(() => { el.dataset.show = 'no'; }, reducedMotion.matches ? 900 : 1300);
}

document.addEventListener('click', event => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const { action, food, id } = target.dataset;
  if (action === 'toggle') {
    const before = readyIds();
    if (store.basket[food] > 0) delete store.basket[food];
    else store.basket[food] = defaultQuantities[food];
    save();
    rerender();
    if (store.basket[food]) {
      bump();
      if (!noticeNewDish(before)) companion.react('look', document.querySelector(`[data-action="toggle"][data-food="${food}"]`));
    }
  } else if (action === 'box') {
    // A box adds to what is already at home; tapping it twice changes nothing.
    for (const [item, value] of boxes[target.dataset.box].items) {
      if (value > 0) store.basket[item] = Math.max(store.basket[item] || 0, value);
    }
    save();
    navigate('#/basket');
  } else if (action === 'inc' || action === 'dec') {
    const before = readyIds();
    const next = (store.basket[food] || 0) + (action === 'inc' ? stepOf(food) : -stepOf(food));
    store.basket[food] = Math.max(0, next);
    save();
    rerender();
    noticeNewDish(before);
  } else if (action === 'jump') {
    document.getElementById(target.dataset.target)?.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' });
  } else if (action === 'to-kitchen') {
    if (routeOf()[0]) pendingJump = 'kitchen';
    else { event.preventDefault(); document.getElementById('kitchen')?.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' }); }
  } else if (action === 'speak') {
    const [, rid, n] = routeOf();
    const step = guides[rid]?.[Number(n) - 1];
    if (step) {
      speechSynthesis.cancel();
      const text = new SpeechSynthesisUtterance(`${step.title}. ${step.instruction} ${step.tip ? `Совет. ${step.tip}` : ''}`);
      text.lang = 'ru-RU';
      const voice = speechSynthesis.getVoices().find(item => item.lang.startsWith('ru'));
      if (voice) text.voice = voice;
      speechSynthesis.speak(text);
    }
  } else if (action === 'to-book') {
    pendingJump = 'book-title';
  } else if (action === 'pick') {
    session.set(`servings:${id}`, target.dataset.servings);
  } else if (action === 'start') {
    const done = doneSteps(id);
    if (!runOf(id) || !done || done >= guides[id].length) startRun(id);
  } else if (action === 'done-step') {
    const number = Number(target.dataset.step);
    const total = guides[id].length;
    if (!runOf(id)) startRun(id);
    const run = runOf(id);
    const done = doneSteps(id);
    const fresh = number === done + 1;
    let gained = 0;
    if (fresh) {
      gained += STEP_POINTS;
      session.set(`step:${id}`, number);
    }
    if (number === total && doneSteps(id) >= total && session.get(`completed:${id}`) !== run) {
      gained += DISH_POINTS;
      store.cooked[id] = (store.cooked[id] || 0) + 1;
      if (!store.days.includes(today())) store.days.push(today());
      session.set(`completed:${id}`, run);
      recordBadges(run);
    }
    store.points += gained;
    save();
    session.set(`earned:${id}`, (Number(session.get(`earned:${id}`)) || 0) + gained);
    for (const score of document.querySelectorAll('.points b, #score-link b')) score.textContent = store.points;
    document.getElementById('score-link').hidden = !store.points;
    cheer(fresh ? (number === total ? 'Последний шаг!' : cheers[(number - 1) % cheers.length]) : 'Этот шаг уже пройден', fresh ? STEP_POINTS : 0);
    if (fresh) companion.react('wave');
    const next = number < total ? `#/cook/${id}/${number + 1}` : finished(id) ? `#/done/${id}` : `#/recipe/${id}`;
    if (reducedMotion.matches) navigate(next); else { target.disabled = true; setTimeout(() => navigate(next), 650); }
  } else if (action === 'check') {
    const key = `checks:${id}:${target.dataset.step}`;
    const ticked = new Set(session.json(key) || []);
    const i = Number(target.dataset.i);
    if (ticked.has(i)) ticked.delete(i); else ticked.add(i);
    session.set(key, JSON.stringify([...ticked]));
    rerender();
    document.querySelector(`[data-action="check"][data-i="${i}"]`)?.focus({ preventScroll: true });
    if (ticked.size === document.querySelectorAll('[data-action="check"]').length) companion.react('wave');
  } else if (action === 'timer-pick') {
    session.set(`timerpick:${target.closest('.timer').dataset.timer}`, target.dataset.i);
    rerender();
    document.querySelector(`[data-action="timer-pick"][data-i="${target.dataset.i}"]`)?.focus({ preventScroll: true });
  } else if (action === 'rate') {
    store.ratings[id] = Number(target.dataset.n);
    recordBadges(runOf(id));
    rerender();
    document.querySelector(`[data-action="rate"][data-n="${target.dataset.n}"]`)?.focus({ preventScroll: true });
    companion.react('wave');
    companion.say(store.ratings[id] >= 4 ? 'Запомню, это любимое!' : 'Запомню!');
  } else if (action === 'timer' || action === 'timer-reset') {
    const box = target.closest('.timer');
    const key = `timer:${box.dataset.timer}`;
    if (action === 'timer') session.set(key, JSON.stringify(toggleTimer(session.json(key), Number(box.dataset.seconds), Date.now())));
    else session.drop(key);
    rerender();
    document.querySelector('[data-action="timer"]')?.focus();
  } else if (action === 'deduct') {
    const recipe = activeRecipe(id);
    const taken = [];
    for (const [item, value] of recipe.ingredients) {
      const have = store.basket[item];
      if (!(have > 0)) continue;
      taken.push(amountOf(item, Math.min(have, value)));
      store.basket[item] = Math.max(0, Math.round(have - value));
    }
    save();
    session.set(`deducted:${id}`, runOf(id));
    session.set(`deductedText:${id}`, taken.length ? `Списали: ${taken.join(', ')}.` : 'Этих продуктов в корзине не было.');
    rerender();
  }
});

// Typing a quantity commits on Enter or when the field loses focus.
document.addEventListener('change', event => {
  const input = event.target.closest('[data-qty]');
  if (!input) return;
  store.basket[input.dataset.qty] = Math.max(0, Math.round(Number(input.value) || 0));
  save();
  rerender();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.matches?.('[data-qty]')) event.target.blur();
});

function bump() {
  const badge = document.getElementById('basket-count');
  badge.dataset.bump = 'no';
  void badge.offsetWidth;
  badge.dataset.bump = 'yes';
}

// Leaving the basket drops products set to zero, as in the main demo.
let lastRoute = routeOf()[0];
addEventListener('hashchange', () => {
  const route = routeOf()[0];
  if (lastRoute === 'basket' && route !== 'basket') {
    for (const [food, value] of Object.entries(store.basket)) if (!(value > 0)) delete store.basket[food];
    save();
  }
  lastRoute = route;
  if (window.speechSynthesis?.speaking) speechSynthesis.cancel();
  render();
  afterRoute();
  if (route === 'done') {
    setTimeout(() => {
      if (routeOf()[0] !== 'done' || document.querySelector('.companion-say')?.hidden === false) return;
      companion.react('wave');
      companion.say('Приятного аппетита!');
    }, reducedMotion.matches ? 0 : 2200);
  }
});

let resizeFrame;
addEventListener('resize', () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(drawTrail);
});
document.fonts?.ready.then(drawTrail);

recordBadges('before');
render();
