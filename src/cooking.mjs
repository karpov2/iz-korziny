const rinse = {
  ingredients: ['buckwheat'],
  image: 'rinse', label: 'Промыть', action: 'Промыть гречку', icon: 'rinse', title: 'Промойте гречку',
  instruction: 'Промойте крупу в сите под проточной водой и пересыпьте в кастрюлю.',
};

const addWater = {
  ingredients: [],
  image: 'water', label: 'Залить', action: 'Залить водой', icon: 'water', title: 'Залейте крупу водой', measure: waterMeasure, hint: 'Добавьте',
  instruction: 'Добавьте воду и щепотку соли. Доведите до кипения.',
};

const simmer = {
  ingredients: [],
  image: 'simmer', label: 'Сварить', action: 'Сварить гречку', icon: 'pot', title: 'Сварите гречку', measure: 'Слабый огонь', hint: 'Нагрев', timerSeconds: 15 * 60,
  instruction: 'Варите под крышкой, пока вода не впитается и гречка не станет мягкой.',
};

const boilPasta = {
  ingredients: ['pasta'],
  image: 'pasta', label: 'Сварить', action: 'Сварить макароны', icon: 'pot', title: 'Сварите макароны',
  instruction: 'Опустите макароны в кипящую подсоленную воду. Время варки посмотрите на упаковке.',
};

const drainPasta = {
  ingredients: [],
  image: 'drain', label: 'Слить', action: 'Слить воду', icon: 'drain', title: 'Слейте воду', measure: 'Дуршлаг', hint: 'Посуда',
  instruction: 'Откиньте макароны на дуршлаг. Когда вода стечёт, верните их в кастрюлю.',
};

const reservePastaWater = {
  ...drainPasta, measure: recipe => recipe.servings === 1 ? '1 ст. ложка воды' : '2 ст. ложки воды', hint: 'Оставьте от варки',
  instruction: 'Отлейте воду в чашку для последнего шага. Остальную слейте через дуршлаг.',
};

const beef = {
  ingredients: ['beef'],
  image: 'beef', label: 'Разобрать', action: 'Разобрать мясо', icon: 'prep', title: 'Разберите тушёнку',
  instruction: 'Разделите крупные кусочки говядины вилкой.',
};

const addFruit = {
  ingredients: ['fruit'], image: 'porridge-fruit', label: 'Добавить', action: 'Добавить сухофрукты', icon: 'mix', title: 'Добавьте сухофрукты',
  instruction: 'Промойте сухофрукты. Крупные кусочки нарежьте, затем вмешайте в готовую кашу.',
};

const flakeSalmon = {
  ingredients: ['salmon'], image: 'flake-salmon', label: 'Разобрать', action: 'Разобрать горбушу', icon: 'fish', title: 'Разберите горбушу',
  instruction: 'Слейте жидкость из банки. Разберите рыбу вилкой и уберите заметные кости.',
};

function saladSteps(vegetable, name) {
  return [
    flakeSalmon,
    {
      ingredients: [vegetable, 'oil'], image: 'salad-' + vegetable, label: 'Смешать', action: 'Смешать салат', icon: 'mix',
      title: 'Смешайте салат',
      instruction: 'Слейте жидкость из банки. Смешайте горбушу, ' + name + ' и подсолнечное масло.',
    },
  ];
}

export const guides = {
  'buckwheat-beef': [
    rinse, addWater, simmer, beef,
    { ingredients: [], image: 'mix-buckwheat-beef', label: 'Смешать', action: 'Добавить мясо', icon: 'mix', title: 'Соедините гречку с мясом', measure: '3–5 минут', hint: 'Прогрев', instruction: 'Добавьте разобранную тушёнку к готовой гречке. Перемешайте и прогрейте под крышкой.' },
  ],
  'pasta-beef': [
    boilPasta, reservePastaWater, beef,
    { ingredients: [], image: 'mix-pasta-beef', label: 'Смешать', action: 'Добавить мясо', icon: 'mix', title: 'Добавьте тушёнку', measure: 'Слабый огонь', hint: 'Нагрев', instruction: 'Смешайте мясо с макаронами и прогрейте. Если суховато, подлейте отложенную воду.' },
  ],
  'pasta-salmon': [
    boilPasta, drainPasta,
    { ingredients: ['salmon', 'peas'], image: 'salmon', label: 'Разобрать', action: 'Разобрать рыбу', icon: 'fish', title: 'Подготовьте горбушу и горошек', instruction: 'Разберите горбушу вилкой, уберите заметные кости. Слейте жидкость с горошка.' },
    { ingredients: ['oil'], image: 'mix-pasta-salmon', label: 'Смешать', action: 'Прогреть блюдо', icon: 'mix', title: 'Смешайте и прогрейте', instruction: 'Добавьте к макаронам горбушу, горошек и масло. Перемешайте и прогрейте.' },
  ],
  'buckwheat-peas': [
    rinse, addWater, simmer,
    { ingredients: ['peas'], image: 'peas', label: 'Добавить', action: 'Добавить горошек', icon: 'peas', title: 'Добавьте горошек', instruction: 'Слейте жидкость из банки. Добавьте горошек к готовой гречке.' },
    { ingredients: ['oil'], image: 'mix-buckwheat-peas', label: 'Прогреть', action: 'Прогреть блюдо', icon: 'mix', title: 'Перемешайте и прогрейте', instruction: 'Влейте масло, перемешайте и прогрейте блюдо на слабом огне.' },
  ],
  'buckwheat-fruit': [
    rinse,
    { ...addWater, instruction: 'Добавьте воду и доведите до кипения.' },
    simmer,
    {
      ingredients: ['milk'], image: 'porridge-milk', label: 'Добавить', action: 'Добавить молоко', icon: 'water', title: 'Влейте молоко',
      measure: '3–5 минут', hint: 'Слабый огонь',
      instruction: 'Влейте молоко в готовую крупу и прогрейте без крышки, помешивая.',
    },
    { ...addFruit, image: 'porridge-buckwheat-fruit' },
  ],
  'oatmeal-fruit': [
    {
      ingredients: ['oats', 'milk'], image: 'porridge-oats', label: 'Сварить', action: 'Сварить овсянку', icon: 'pot', title: 'Сварите овсянку',
      instruction: 'Нагрейте молоко, всыпьте хлопья. Варите на слабом огне, помешивая, по времени на упаковке.',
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
