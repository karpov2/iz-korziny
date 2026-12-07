export function createRecipeBanner(recipes, meta) {
  const banner = document.getElementById('recipe-banner');
  const link = document.getElementById('hero-recipe');
  const caption = document.getElementById('hero-caption');
  const controls = banner.querySelector('.banner-controls');
  const play = document.getElementById('banner-play');
  const counter = document.getElementById('banner-position');
  const announcement = document.getElementById('banner-announcement');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const photos = new Map([[link.querySelector('img').dataset.bannerPhoto, link.querySelector('img')]]);
  for (const { id } of recipes) {
    if (photos.has(id)) continue;
    const photo = document.createElement('span');
    photo.className = 'hero-photo dish-photo';
    photo.dataset.dish = id;
    photo.setAttribute('aria-hidden', 'true');
    link.insertBefore(photo, caption);
    photos.set(id, photo);
  }

  let dishes = [];
  let index = 0;
  let box;
  let note = '';
  let visible = false;
  let hovering = false;
  let touching = false;
  let autoplay = !motion.matches;
  let explicitPlay = false;
  let timer;

  function schedule() {
    clearTimeout(timer);
    if (!autoplay || dishes.length < 2 || !visible || document.hidden || touching || banner.closest('[hidden]') || document.querySelector('dialog[open]')) return;
    if (!explicitPlay && (hovering || banner.contains(document.activeElement))) return;
    timer = setTimeout(() => {
      index = (index + 1) % dishes.length;
      paint();
    }, 5000);
  }

  function paint(announce = false) {
    const dish = dishes[index];
    const url = new URL(location.href);
    url.hash = '';
    url.searchParams.set('box', box);
    url.searchParams.set('view', 'recipe');
    url.searchParams.set('recipe', dish.id);
    url.searchParams.set('from', 'banner');
    url.searchParams.delete('step');
    url.searchParams.set('servings', dish.servings);
    link.href = url.pathname + url.search;
    link.dataset.recipe = dish.id;
    link.dataset.servings = dish.servings;
    for (const [id, photo] of photos) photo.classList.toggle('is-current', id === dish.id);
    const title = document.createElement('strong');
    title.textContent = dish.title;
    caption.replaceChildren(title, meta(dish));
    if (note) {
      const context = document.createElement('small');
      context.className = 'banner-note';
      context.textContent = note;
      caption.append(context);
    }
    link.setAttribute('aria-label', 'Открыть рецепт «' + dish.title + '». ' + [...caption.querySelectorAll('.recipe-meta span')].map(el => el.textContent).join(', ') + (note ? '. ' + note : ''));
    controls.hidden = dishes.length < 2;
    const playLabel = autoplay ? 'Приостановить смену рецептов' : 'Включить автоматическую смену рецептов';
    play.setAttribute('aria-label', playLabel);
    play.title = playLabel;
    play.dataset.playing = String(autoplay);
    counter.textContent = (index + 1) + ' / ' + dishes.length;
    if (announce) announcement.textContent = dish.title + '. Рецепт ' + (index + 1) + ' из ' + dishes.length;
    schedule();
  }

  function move(direction) {
    autoplay = false;
    explicitPlay = false;
    index = (index + direction + dishes.length) % dishes.length;
    paint(true);
  }

  document.getElementById('banner-prev').addEventListener('click', () => move(-1));
  document.getElementById('banner-next').addEventListener('click', () => move(1));
  play.addEventListener('click', () => {
    autoplay = !autoplay;
    explicitPlay = autoplay;
    paint();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .3;
    schedule();
  }, { threshold: [0, .3] }).observe(banner);
  banner.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return;
    hovering = true;
    explicitPlay = false;
    schedule();
  });
  banner.addEventListener('pointerleave', () => { hovering = false; schedule(); });
  banner.addEventListener('pointerdown', () => { touching = true; schedule(); });
  function release() {
    if (!touching) return;
    touching = false;
    schedule();
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  banner.addEventListener('focusin', () => { explicitPlay = false; schedule(); });
  banner.addEventListener('focusout', () => queueMicrotask(schedule));
  document.addEventListener('visibilitychange', schedule);
  const about = document.getElementById('about-dialog');
  new MutationObserver(schedule).observe(about, { attributes: true, attributeFilter: ['open'] });
  motion.addEventListener('change', () => {
    autoplay = !motion.matches;
    explicitPlay = false;
    if (dishes.length) paint();
  });

  return {
    update(nextBox, nextDishes, nextNote) {
      const previous = box === nextBox && dishes[index]?.id;
      box = nextBox;
      note = nextNote;
      dishes = nextDishes;
      index = Math.max(0, dishes.findIndex(dish => dish.id === previous));
      paint();
    },
    restore(id) {
      const position = dishes.findIndex(dish => dish.id === id);
      if (position < 0) return;
      index = position;
      paint();
    },
  };
}
