import { companionGait } from './companion-gait.mjs';

const art = {
  standing: 'companion.webp',
  seated: 'companion-seated.webp',
  rising: 'companion-rising.webp',
};

const artHeight = 120;
const artWidth = 102;
const edge = 9;
const scrollPause = 420;
const scrollThreshold = 120;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function cookingCompanion() {
  const runway = document.createElement('div');
  runway.className = 'companion-runway';
  runway.setAttribute('aria-hidden', 'true');
  const figure = document.createElement('span');
  figure.className = 'companion';
  const body = document.createElement('span');
  body.className = 'companion-body';
  figure.append(body);
  // A speech line above the head; a page without its styles never shows it.
  const bubble = document.createElement('span');
  bubble.className = 'companion-say';
  bubble.hidden = true;
  runway.append(figure, bubble);
  document.body.append(runway);
  let sayTimer;
  const decoded = {};
  for (const [pose, file] of Object.entries(art)) {
    const image = document.createElement('img');
    image.src = new URL(`../assets/${file}`, import.meta.url).href;
    image.alt = '';
    image.draggable = false;
    image.fetchPriority = pose === 'standing' ? 'auto' : 'low';
    image.className = 'companion-art';
    image.dataset.poseArt = pose;
    body.append(image);
    decoded[pose] = image.decode();
  }
  const gait = companionGait(body);
  gait.frame(0, 0, .016, 1);
  let loadingGait = true;
  let waitingToWalk = false;
  gait.ready.then(() => { figure.dataset.walkReady = ''; }, () => {}).then(() => {
    loadingGait = false;
    if (waitingToWalk) startWalking();
  });
  decoded.rising.then(() => { figure.dataset.riseReady = ''; }, () => {});
  Promise.allSettled([decoded.standing, decoded.seated]);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let panel;
  let position;
  let destination;
  let motionFrame;
  let lastFrame = 0;
  let vx = 0;
  let vy = 0;
  let afterMove;
  let poseTimer;
  let idleTimer;
  let scrollTimer;
  let lastIdle;
  let leaveAfter = performance.now() + 15000;
  let scrollOrigin = scrollY;
  let idleAfter = 0;

  function pose(name) {
    figure.dataset.pose = name;
  }

  function draw() {
    const { x, y, size } = position;
    figure.style.transform = `translate3d(${x - artWidth / 2}px,${y - artHeight}px,0) scale(${size / artHeight})`;
    placeBubble();
  }

  // A page with a sticky header sets --companion-top so the potato never walks under it.
  function topInset() {
    return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--companion-top')) || 0;
  }

  function placeBubble() {
    if (bubble.hidden || !position) return;
    const half = bubble.offsetWidth / 2;
    const x = clamp(position.x, half + edge, document.documentElement.clientWidth - half - edge);
    const above = position.y - position.size - bubble.offsetHeight - 6;
    const y = above - scrollY < topInset() + edge ? position.y + 6 : above;
    bubble.style.transform = `translate3d(${x - half}px,${y}px,0)`;
  }

  function say(text, duration = 3200) {
    clearTimeout(sayTimer);
    bubble.textContent = text;
    bubble.hidden = false;
    placeBubble();
    sayTimer = setTimeout(() => { bubble.hidden = true; }, duration);
  }

  // The page asks for a wave, or a look toward the thing the player just touched.
  function react(kind, node) {
    if (reduced.matches || !position || motionFrame !== undefined || document.hidden) return;
    clearActivity();
    if (node) {
      const box = node.getBoundingClientRect();
      figure.dataset.direction = box.left + box.width / 2 < position.x ? 'left' : 'right';
    }
    idleAfter = performance.now() + 2600;
    if (kind === 'wave') {
      changePosture('standing', () => {
        figure.dataset.wave = '';
        idleTimer = setTimeout(() => { delete figure.dataset.wave; scheduleIdle(); }, 950);
      });
    } else {
      figure.dataset.look = figure.dataset.direction === 'left' ? 'left' : 'right';
      idleTimer = setTimeout(() => { delete figure.dataset.look; scheduleIdle(); }, 1200);
    }
  }

  function onScreen(point) {
    return { ...point, y: point.y - window.scrollY };
  }

  function inDocument(point) {
    return { ...point, y: point.y + window.scrollY };
  }

  function viewportPoint(x, y, size) {
    const width = document.documentElement.clientWidth;
    const height = window.innerHeight;
    const safeSize = Math.min(size, height * .35, width * .3);
    const halfWidth = safeSize * artWidth / artHeight / 2;
    return {
      x: clamp(x, halfWidth + edge, width - halfWidth - edge),
      y: clamp(y, safeSize + edge + topInset(), height - edge),
      size: safeSize,
    };
  }

  function visiblePerch(preferFirst = false) {
    const perches = [...panel.querySelectorAll('.companion-perch')];
    const visible = perches.filter(node => {
      const { top, bottom } = node.getBoundingClientRect();
      return top >= 0 && bottom <= innerHeight * (node.classList.contains('hero-perch') ? 1 : .88);
    });
    const node = preferFirst ? visible[0] : visible.at(-1);
    if (!node) return null;
    const { left, width, height, bottom } = node.getBoundingClientRect();
    const cook = node.classList.contains('cook-perch');
    const size = cook ? parseFloat(getComputedStyle(node).getPropertyValue('--perch-height')) : height;
    return viewportPoint(left + width / 2, bottom + (cook ? 2 : 0), size);
  }

  function rightSide(y, size = 62) {
    return viewportPoint(document.documentElement.clientWidth, y, size);
  }

  function reentryLane(point, above) {
    const grid = panel.querySelector('.product-grid');
    if (!grid) return point;
    const { top, right, bottom, width } = grid.getBoundingClientRect();
    const routeTop = above ? 0 : point.y - point.size;
    const routeBottom = above ? point.y : innerHeight;
    if (!width || bottom < routeTop || top > routeBottom) return point;
    const gutter = document.documentElement.clientWidth - right;
    const fitsRight = gutter >= point.size * artWidth / artHeight + edge;
    figure.dataset.direction = fitsRight ? 'left' : 'right';
    if (fitsRight) return rightSide(point.y, point.size);
    // The transparent margin can tuck past the viewport without cutting the art.
    return { ...point, x: point.size * artWidth / artHeight / 2 - 3 };
  }

  function openSpot(preferred, { canChangeSides = true, direction = 0 } = {}) {
    const occupied = [...panel.querySelectorAll('h1, h2, p, a, button, label, input, .hero-caption, .timer-time, .timer-status'),
      ...document.querySelectorAll('.masthead a, .masthead button')]
      .map(node => node.getBoundingClientRect())
      .filter(box => box.width && box.height && box.bottom > 0 && box.top < innerHeight);
    let best = preferred;
    let bestScore = Infinity;
    const width = document.documentElement.clientWidth;
    const sides = [preferred.x];
    if (canChangeSides) sides.push(preferred.x < width / 2 ? width : 0);
    for (const x of sides) {
      for (let y = preferred.size + edge; y <= innerHeight; y += 20) {
        const point = viewportPoint(x, y, preferred.size);
        if (!canChangeSides) point.x = preferred.x;
        const half = point.size * artWidth / artHeight / 2 + 4;
        const overlap = occupied.reduce((area, box) => area
          + Math.max(0, Math.min(point.x + half, box.right) - Math.max(point.x - half, box.left))
          * Math.max(0, Math.min(point.y + 3, box.bottom) - Math.max(point.y - point.size - 3, box.top)), 0);
        const wrongWay = position ? Math.max(0, (onScreen(position).y - point.y) * direction) : 0;
        const score = overlap * 6 + Math.abs(point.y - preferred.y) + Math.abs(point.x - preferred.x) * 1.4 + wrongWay * 4;
        if (score >= bestScore) continue;
        best = point;
        bestScore = score;
      }
    }
    return best;
  }

  function clearActivity() {
    clearTimeout(poseTimer);
    clearTimeout(idleTimer);
    delete figure.dataset.look;
    delete figure.dataset.wave;
  }

  function settled() {
    if (figure.dataset.pose === 'walking' || figure.dataset.pose === 'rising') pose('standing');
    const next = afterMove;
    afterMove = undefined;
    if (next) next();
  }

  function travelMark(name) {
    figure.dataset.activity = name;
  }

  function advance(now) {
    motionFrame = undefined;
    const dt = clamp((now - (lastFrame || now - 16)) / 1000, .001, .04);
    lastFrame = now;
    const dx = destination.x - position.x;
    const dy = destination.y - position.y;
    const distance = Math.hypot(dx, dy);
    const sizeDelta = destination.size - position.size;
    if (distance <= 1.2 && Math.hypot(vx, vy) < 10 && Math.abs(sizeDelta) < 1) {
      position = { ...destination };
      vx = vy = lastFrame = 0;
      gait.frame(0, 0, .016, position.size / artHeight);
      draw();
      settled();
      return;
    }

    const activity = figure.dataset.activity;
    const stride = (activity === 'follow' ? 50 : activity === 'cross' ? 76 : 64) * position.size / artHeight;
    const speed = Math.min(stride, distance * (activity === 'follow' ? 2 : 5));
    const ease = 1 - Math.exp(-(activity === 'follow' ? 4.5 : 7) * dt);
    vx += ((distance ? dx / distance * speed : 0) - vx) * ease;
    vy += ((distance ? dy / distance * speed : 0) - vy) * ease;
    position.x += vx * dt;
    position.y += vy * dt;
    position.size += sizeDelta * (1 - Math.exp(-4.5 * dt));
    if (Math.abs(vx) > 26) figure.dataset.direction = vx < 0 ? 'left' : 'right';
    gait.frame(vx * dt, vy * dt, dt, position.size / artHeight, figure.dataset.direction === 'left' ? -1 : 1);
    draw();
    motionFrame = requestAnimationFrame(advance);
  }

  function startWalking() {
    if (reduced.matches) return;
    if (loadingGait) {
      waitingToWalk = true;
      return;
    }
    waitingToWalk = false;
    delete figure.dataset.gesture;
    pose('walking');
    if (motionFrame === undefined) motionFrame = requestAnimationFrame(advance);
  }

  function goTo(target, activity, onArrival) {
    destination = inDocument(target);
    afterMove = onArrival;
    travelMark(activity);
    if (reduced.matches) {
      position = { ...destination };
      draw();
      settled();
      return;
    }
    if (motionFrame !== undefined) return;
    if (Math.hypot(destination.x - position.x, destination.y - position.y) < 3 && Math.abs(destination.size - position.size) < 1) {
      settled();
      return;
    }
    if (figure.dataset.pose === 'seated' || figure.dataset.pose === 'rising') {
      changePosture('standing', startWalking);
    } else startWalking();
  }

  function changePosture(next, onDone) {
    clearTimeout(poseTimer);
    if (figure.dataset.pose === next) {
      delete figure.dataset.gesture;
      onDone?.();
      return;
    }
    const alreadyBent = figure.dataset.pose === 'rising';
    figure.dataset.gesture = next === 'seated' ? 'sit' : 'rise';
    poseTimer = setTimeout(() => {
      pose('rising');
      poseTimer = setTimeout(() => {
        pose(next);
        poseTimer = setTimeout(() => {
          delete figure.dataset.gesture;
          onDone?.();
        }, 160);
      }, 390);
    }, alreadyBent ? 0 : 220);
  }

  function scheduleIdle() {
    if (reduced.matches) return;
    if (panel.dataset.panel === 'cook') {
      idleTimer = setTimeout(() => changePosture('seated'), 1700);
      return;
    }
    idleTimer = setTimeout(chooseActivity, 3900 + Math.random() * 3300);
  }

  function chooseActivity() {
    const screen = onScreen(position);
    if (document.hidden || scrollTimer !== undefined || performance.now() < idleAfter
      || screen.y < 0 || screen.y - screen.size > innerHeight) {
      scheduleIdle();
      return;
    }
    const choices = ['look', 'settle', 'approach', 'cross', 'wave'];
    if (performance.now() >= leaveAfter) choices.push('leave');
    const options = choices.filter(action => action !== lastIdle);
    const action = options[Math.floor(Math.random() * options.length)];
    lastIdle = action;
    travelMark(action);
    if (action === 'settle') {
      changePosture(figure.dataset.pose === 'seated' ? 'standing' : 'seated', scheduleIdle);
    } else if (action === 'look') {
      figure.dataset.look = Math.random() < .5 ? 'left' : 'right';
      idleTimer = setTimeout(() => { delete figure.dataset.look; scheduleIdle(); }, 1200);
    } else if (action === 'wave') {
      changePosture('standing', () => {
        figure.dataset.wave = '';
        idleTimer = setTimeout(() => { delete figure.dataset.wave; scheduleIdle(); }, 950);
      });
    } else if (action === 'approach' || action === 'cross') {
      const width = document.documentElement.clientWidth;
      const side = position.x > width / 2 ? -1 : 1;
      const x = action === 'cross' ? (side < 0 ? 0 : width) : position.x + side * 48;
      goTo(openSpot(viewportPoint(x, screen.y, position.size), { canChangeSides: action !== 'cross' }), action, scheduleIdle);
    } else {
      leaveAfter = performance.now() + 26000 + Math.random() * 16000;
      const width = document.documentElement.clientWidth;
      const side = position.x > width / 2 ? 1 : -1;
      const exit = side > 0 ? width + position.size / 2 + 5 : -position.size / 2 - 5;
      const returnPoint = inDocument(viewportPoint(position.x, screen.y, position.size));
      goTo({ ...screen, x: exit }, 'leave', () => {
        idleTimer = setTimeout(() => goTo(onScreen(returnPoint), 'return', scheduleIdle), 680 + Math.random() * 520);
      });
    }
  }

  function stopScrolling() {
    scrollTimer = undefined;
    if (!position) return;
    const delta = scrollY - scrollOrigin;
    const screen = onScreen(position);
    const above = screen.y <= 0;
    const below = screen.y - screen.size >= innerHeight;
    if (!above && !below && Math.abs(delta) < scrollThreshold) return;
    scrollOrigin = scrollY;
    const direction = above ? 1 : below ? -1 : Math.sign(delta);
    const distance = Math.min(innerHeight * .24, Math.max(65, Math.abs(delta) * .24));
    const targetY = above ? innerHeight * .35 : below ? innerHeight * .72 : screen.y + direction * distance;
    let preferred = viewportPoint(position.x, targetY, position.size);
    clearActivity();
    if (above || below) {
      // Catch up outside the clipping edge. The visible part of the route is walked.
      const entryY = above ? -5 : innerHeight + screen.size + 5;
      preferred = reentryLane(preferred, above);
      position = { ...position, x: preferred.x, y: scrollY + entryY };
      vx = vy = lastFrame = 0;
      draw();
    }
    goTo(openSpot(preferred, { canChangeSides: false, direction }), 'follow', scheduleIdle);
  }

  addEventListener('scroll', () => {
    const now = performance.now();
    idleAfter = now + 4600;
    leaveAfter = Math.max(leaveAfter, now + 10000);
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(stopScrolling, scrollPause);
  }, { passive: true });

  addEventListener('resize', () => {
    if (!position) return;
    const bounds = viewportPoint(position.x, 0, position.size);
    position = { ...position, x: bounds.x, size: bounds.size };
    if (destination) {
      const target = viewportPoint(destination.x, 0, position.size);
      destination = { ...destination, size: target.size };
      if (figure.dataset.activity !== 'leave') destination.x = target.x;
    }
    draw();
  });

  reduced.addEventListener('change', () => {
    cancelAnimationFrame(motionFrame);
    motionFrame = undefined;
    waitingToWalk = false;
    clearActivity();
    delete figure.dataset.gesture;
    vx = vy = lastFrame = 0;
    pose('standing');
    goTo(visiblePerch() || viewportPoint(position.x, onScreen(position).y, position.size), 'dock', scheduleIdle);
  });

  const show = nextPanel => {
    if (panel === nextPanel) return;
    panel = nextPanel;
    clearTimeout(sayTimer);
    bubble.hidden = true;
    clearActivity();
    clearTimeout(scrollTimer);
    cancelAnimationFrame(motionFrame);
    scrollTimer = motionFrame = undefined;
    waitingToWalk = false;
    delete figure.dataset.gesture;
    lastIdle = undefined;
    scrollOrigin = scrollY;
    idleAfter = vx = vy = lastFrame = 0;
    const target = visiblePerch(true) || openSpot(rightSide(innerHeight * .43));
    const start = reduced.matches ? target : { ...target, x: document.documentElement.clientWidth + target.size / 2 + 5 };
    position = inDocument(start);
    pose('standing');
    draw();
    goTo(target, 'enter', scheduleIdle);
  };
  show.react = react;
  show.say = say;
  return show;
}
