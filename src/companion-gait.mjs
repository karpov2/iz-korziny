const strideLength = 36;
const verticalStrideLength = 22;
const contact = .61;
const turn = 2 * Math.PI;

// At full stride, the planted foot moves backwards in local coordinates at
// exactly the rate at which the body advances. The other foot clears the floor.
export function footAt(phase, strength) {
  const part = phase % 1;
  const halfStance = strideLength * contact / 2;
  if (part <= contact) return { offset: (halfStance - strideLength * part) * strength, lift: 0, pitch: 0 };
  const swing = (part - contact) / (1 - contact);
  const forward = swing * swing * (3 - 2 * swing);
  return {
    offset: (2 * halfStance * forward - halfStance) * strength,
    lift: 6.5 * Math.sin(Math.PI * swing) * strength,
    pitch: -10 * Math.sin(turn * swing) * strength,
  };
}

function shape(className) {
  const node = document.createElement('span');
  node.className = className;
  return node;
}

function art(name, className) {
  const image = document.createElement('img');
  image.className = className;
  image.src = new URL(`../assets/companion-${name}.webp`, import.meta.url).href;
  image.alt = '';
  image.draggable = false;
  return image;
}

export function companionGait(parent) {
  const stage = shape('companion-gait');
  const upper = shape('gait-upper');
  const torso = art('walk-body', 'gait-torso');
  const arms = [shape('gait-arm gait-far'), shape('gait-arm')];
  const hands = arms.map(arm => {
    const image = art('walk-arm', 'gait-limb-art');
    arm.append(image);
    return image;
  });
  const feet = [shape('gait-foot gait-far'), shape('gait-foot')];
  const soles = feet.map(foot => {
    const image = art('walk-foot', 'gait-limb-art');
    foot.append(image);
    return image;
  });
  upper.append(arms[0], torso, arms[1]);
  stage.append(...feet, upper);
  parent.append(stage);
  const ready = Promise.all([torso, ...hands, ...soles].map(image => image.decode()));
  let phase = 0;

  function frame(dx, dy, elapsed, scale, facing = 1) {
    const distance = Math.hypot(dx, dy);
    const localDistance = distance / Math.max(scale, .001);
    const speed = localDistance / elapsed;
    const strength = Math.min(1, speed / 25);
    const along = distance ? dx * facing / distance : 0;
    const down = distance ? dy / distance : 0;
    const vertical = Math.abs(down);
    const stride = strideLength + (verticalStrideLength - strideLength) * vertical;
    phase = (phase + localDistance / stride) % 1;

    const transfer = Math.sin((phase - .055) * turn) * strength;
    const rise = -.65 * (1 - Math.cos(phase * turn * 2)) * strength;
    upper.style.transform = `translate(${transfer * 1.25}px, ${rise}px) rotate(${transfer * 1.2}deg)`;
    for (const [index, arm] of arms.entries()) {
      const armPhase = (phase + (1 - index) * .5 - contact / 2) * turn;
      const swing = Math.sin(armPhase) * strength * 6;
      const flex = Math.sin(armPhase - .48) * strength * (index === 0 ? 2 : -2);
      arm.style.transform = `rotate(${swing}deg)`;
      hands[index].style.transform = `skewX(${flex}deg)`;
    }
    for (const [index, foot] of feet.entries()) {
      const { offset, lift, pitch } = footAt(phase + index * .5, strength);
      const travel = offset * stride / strideLength;
      const baseY = (index ? 106 : 104) - 5.3 * strength * vertical;
      // Project stance along the actual travel direction so it cancels body travel.
      const footX = (index ? 43 + vertical : 56 - vertical) + travel * along;
      const footY = baseY + travel * down - lift * (1 - .35 * vertical);
      foot.style.transform = `translate(${footX - 6}px, ${footY}px) rotate(${pitch}deg)`;
      // Most of the ankle stays under the torso. Only bridge the gap in vertical steps.
      foot.style.setProperty('--ankle-length', `${Math.max(0, footY - 94) * vertical * strength}px`);
    }
  }

  return { ready, frame };
}
