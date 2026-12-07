const rinse = {
  ingredients: ['buckwheat'],
  image: 'rinse', label: 'Промыть', action: 'Промыть гречку', icon: 'rinse', title: 'Промойте гречку',
  instruction: 'Промойте крупу в сите под проточной водой и пересыпьте в кастрюлю.',
  tools: ['сито', 'кастрюля'],
  tip: 'Перетирайте крупу пальцами под струёй, пока вода не станет почти прозрачной: так уйдут пыль и шелуха.',
};

const addWater = {
  ingredients: [],
  image: 'water', label: 'Залить', action: 'Залить водой', icon: 'water', title: 'Залейте крупу водой', measure: waterMeasure, hint: 'Добавьте',
  instruction: 'Добавьте воду и щепотку соли. Доведите до кипения.',
  tools: ['кастрюля'],
  tip: 'Солите слегка: тушёнка и консервы уже солёные, досолить можно в конце.',
};

const simmer = {
  ingredients: [],
  image: 'simmer', label: 'Сварить', action: 'Сварить гречку', icon: 'pot', title: 'Сварите гречку', measure: 'Слабый огонь', hint: 'Нагрев', timerSeconds: 15 * 60,
  instruction: 'Варите под крышкой, пока вода не впитается и гречка не станет мягкой.',
  tools: ['крышка'],
  tip: 'Не мешайте и не поднимайте крышку. Если вода ушла, а крупа ещё жёсткая, подлейте 2–3 ложки кипятка.',
};

const boilPasta = {
  ingredients: ['pasta'],
  image: 'pasta', label: 'Сварить', action: 'Сварить макароны', icon: 'pot', title: 'Сварите макароны',
  instruction: 'Опустите макароны в кипящую подсоленную воду. Помешайте в первую минуту, чтобы не слиплись.',
  timerSeconds: 8 * 60,
  timerOptions: [{ label: 'Твёрже', seconds: 8 * 60 }, { label: 'Мягче', seconds: 10 * 60 }],
  tools: ['кастрюля', 'ложка'],
  tip: 'Рожки варятся 8–10 минут. За минуту до конца попробуйте одну; если на пачке другое время, ставьте его.',
};

const drainPasta = {
  ingredients: [],
  image: 'drain', label: 'Слить', action: 'Слить воду', icon: 'drain', title: 'Слейте воду', measure: 'Дуршлаг', hint: 'Посуда',
  instruction: 'Откиньте макароны на дуршлаг. Когда вода стечёт, верните их в кастрюлю.',
  tools: ['дуршлаг'],
  tip: 'Не промывайте макароны: без крахмала к ним хуже пристают масло и рыба.',
};

const reservePastaWater = {
  ...drainPasta, measure: recipe => recipe.servings === 1 ? '1 ст. ложка воды' : '2 ст. ложки воды', hint: 'Оставьте от варки',
  instruction: 'Отлейте воду в чашку для последнего шага. Остальную слейте через дуршлаг.',
  tools: ['чашка', 'дуршлаг'],
  tip: 'В воде от варки есть крахмал: пара ложек сделает блюдо сочнее.',
};

const beef = {
  ingredients: ['beef'],
  image: 'beef', label: 'Разобрать', action: 'Разобрать мясо', icon: 'prep', title: 'Разберите тушёнку',
  instruction: 'Разделите крупные кусочки говядины вилкой.',
  tools: ['вилка', 'тарелка'],
  tip: 'Жир сверху банки можно снять ложкой или оставить для вкуса.',
};

const addFruit = {
  ingredients: ['fruit'], image: 'porridge-fruit', label: 'Добавить', action: 'Добавить сухофрукты', icon: 'mix', title: 'Добавьте сухофрукты',
  instruction: 'Промойте сухофрукты. Крупные кусочки нарежьте, затем вмешайте в готовую кашу.',
  tools: ['сито', 'нож'],
  tip: 'Жёсткие сухофрукты станут мягче, если залить их кипятком на 5 минут.',
};

const flakeSalmon = {
  ingredients: ['salmon'], image: 'flake-salmon', label: 'Разобрать', action: 'Разобрать горбушу', icon: 'fish', title: 'Разберите горбушу',
  instruction: 'Слейте жидкость из банки. Разберите рыбу вилкой и уберите заметные кости.',
  tools: ['вилка', 'миска'],
  tip: 'Кости в консервах мягкие и съедобные: убирайте только крупные, если они мешают.',
};

function saladSteps(vegetable, name) {
  return [
    flakeSalmon,
    {
      ingredients: [vegetable, 'oil'], image: 'salad-' + vegetable, label: 'Смешать', action: 'Смешать салат', icon: 'mix',
      title: 'Смешайте салат',
      instruction: 'Слейте жидкость из банки. Смешайте горбушу, ' + name + ' и подсолнечное масло.',
      tools: ['миска', 'ложка'],
      tip: 'Сначала попробуйте, потом солите: горбуша уже солёная.',
    },
  ];
}

export const guides = {
  'buckwheat-beef': [
    rinse, addWater, simmer, beef,
    { ingredients: [], image: 'mix-buckwheat-beef', label: 'Смешать', action: 'Добавить мясо', icon: 'mix', title: 'Соедините гречку с мясом', measure: '3–5 минут', hint: 'Прогрев', instruction: 'Добавьте разобранную тушёнку к готовой гречке. Перемешайте и прогрейте под крышкой.', tools: ['ложка', 'крышка'], tip: 'Тушёнка уже солёная: попробуйте, прежде чем досаливать.' },
  ],
  'pasta-beef': [
    boilPasta, reservePastaWater, beef,
    { ingredients: [], image: 'mix-pasta-beef', label: 'Смешать', action: 'Добавить мясо', icon: 'mix', title: 'Добавьте тушёнку', measure: 'Слабый огонь', hint: 'Нагрев', instruction: 'Смешайте мясо с макаронами и прогрейте. Если суховато, подлейте отложенную воду.', tools: ['ложка'], tip: 'Прогревайте на слабом огне и помешивайте, тогда макароны не пригорят.' },
  ],
  'pasta-salmon': [
    boilPasta, drainPasta,
    { ingredients: ['salmon', 'peas'], image: 'salmon', label: 'Разобрать', action: 'Разобрать рыбу', icon: 'fish', title: 'Подготовьте горбушу и горошек', instruction: 'Разберите горбушу вилкой, уберите заметные кости. Слейте жидкость с горошка.', tools: ['вилка', 'миска'], tip: 'Мелкие кости в консервах мягкие, их можно есть.' },
    { ingredients: ['oil'], image: 'mix-pasta-salmon', label: 'Смешать', action: 'Прогреть блюдо', icon: 'mix', title: 'Смешайте и прогрейте', instruction: 'Добавьте к макаронам горбушу, горошек и масло. Перемешайте и прогрейте.', tools: ['ложка'], tip: 'Хватит 2–3 минут: рыба и горошек уже готовы, их нужно только согреть.' },
  ],
  'buckwheat-peas': [
    rinse, addWater, simmer,
    { ingredients: ['peas'], image: 'peas', label: 'Добавить', action: 'Добавить горошек', icon: 'peas', title: 'Добавьте горошек', instruction: 'Слейте жидкость из банки. Добавьте горошек к готовой гречке.', tools: ['ложка'], tip: 'Горошек кладут в конце, чтобы он остался ярким и не разварился.' },
    { ingredients: ['oil'], image: 'mix-buckwheat-peas', label: 'Прогреть', action: 'Прогреть блюдо', icon: 'mix', title: 'Перемешайте и прогрейте', instruction: 'Влейте масло, перемешайте и прогрейте блюдо на слабом огне.', tools: ['ложка'], tip: 'Если дома есть сливочное масло, можно взять его вместо подсолнечного.' },
  ],
  'buckwheat-fruit': [
    rinse,
    { ...addWater, instruction: 'Добавьте воду и доведите до кипения.', tip: 'Соль здесь не нужна: каша будет сладкой.' },
    simmer,
    {
      ingredients: ['milk'], image: 'porridge-milk', label: 'Добавить', action: 'Добавить молоко', icon: 'water', title: 'Влейте молоко',
      measure: '3–5 минут', hint: 'Слабый огонь',
      instruction: 'Влейте молоко в готовую крупу и прогрейте без крышки, помешивая.',
      tools: ['ложка'],
      tip: 'Не отходите от плиты: молоко быстро убегает.',
    },
    { ...addFruit, image: 'porridge-buckwheat-fruit' },
  ],
  'oatmeal-fruit': [
    {
      ingredients: ['oats', 'milk'], image: 'porridge-oats', label: 'Сварить', action: 'Сварить овсянку', icon: 'pot', title: 'Сварите овсянку',
      instruction: 'Нагрейте молоко, всыпьте хлопья. Варите на слабом огне, помешивая.',
      timerSeconds: 5 * 60,
      timerOptions: [{ label: 'Тонкие хлопья', seconds: 5 * 60 }, { label: 'Геркулес', seconds: 15 * 60 }],
      tools: ['кастрюля', 'ложка'],
      tip: 'Сыпьте хлопья понемногу и сразу мешайте, тогда не будет комков.',
    },
    addFruit,
  ],
  'salmon-pea-salad': saladSteps('peas', 'горошек'),
  'salmon-corn-salad': saladSteps('corn', 'кукурузу'),
};

export function waterMeasure(recipe) {
  const amounts = new Set(recipe.waterPerServing.map(ml => ml * recipe.servings));
  return [...amounts].join('–') + ' мл воды';
}
