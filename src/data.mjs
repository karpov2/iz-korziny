export const foods = {
  buckwheat: { name: 'Гречка', genitive: 'гречки', unit: 'г' },
  oats: { name: 'Овсяные хлопья', genitive: 'овсяных хлопьев', unit: 'г' },
  pasta: { name: 'Макароны', genitive: 'макарон', unit: 'г' },
  beef: { name: 'Тушёная говядина', genitive: 'тушёной говядины', unit: 'г' },
  salmon: { name: 'Горбуша в банке', genitive: 'горбуши', unit: 'г' },
  peas: { name: 'Зелёный горошек', genitive: 'зелёного горошка', unit: 'г' },
  corn: { name: 'Кукуруза в банке', genitive: 'кукурузы', unit: 'г' },
  oil: { name: 'Подсолнечное масло', genitive: 'подсолнечного масла', unit: 'мл' },
  milk: { name: 'Молоко', genitive: 'молока', unit: 'мл' },
  fruit: { name: 'Сухофрукты', genitive: 'сухофруктов', unit: 'г' },
};

const baseItems = [
  ['buckwheat', 800],
  ['pasta', 450],
  ['oats', 0],
  ['peas', 200],
  ['corn', 0],
  ['oil', 500],
  ['milk', 1000],
  ['fruit', 150],
];

export const defaultQuantities = {
  ...Object.fromEntries(baseItems),
  beef: 325,
  salmon: 200,
  oats: 400,
  corn: 200,
};

export const boxes = {
  beef: { label: 'С тушёнкой', items: [...baseItems.slice(0, 2), ['beef', defaultQuantities.beef], ...baseItems.slice(2)] },
  fish: { label: 'С горбушей', items: [...baseItems.slice(0, 2), ['salmon', defaultQuantities.salmon], ...baseItems.slice(2)] },
};

export const recipes = [
  {
    id: 'buckwheat-beef',
    title: 'Гречка с тушёнкой',
    summary: 'Рассыпчатая гречка и тушёная говядина.',
    minutes: 25,
    servings: 2,
    equipment: 'Сито и кастрюля с крышкой',
    ingredients: [['buckwheat', 150], ['beef', 200]],
    waterPerServing: [150, 175],
    pantry: 'Соль по вкусу',
  },
  {
    id: 'pasta-beef',
    title: 'Макароны с тушёнкой',
    summary: 'Простой ужин из двух продуктов.',
    minutes: 20,
    servings: 2,
    equipment: 'Кастрюля и дуршлаг',
    ingredients: [['pasta', 180], ['beef', 200]],
    pantry: 'Вода для варки, соль по вкусу',
  },
  {
    id: 'pasta-salmon',
    title: 'Макароны с горбушей',
    summary: 'Макароны с горбушей и зелёным горошком.',
    minutes: 20,
    servings: 2,
    equipment: 'Кастрюля и дуршлаг',
    ingredients: [['pasta', 180], ['salmon', 150], ['peas', 80], ['oil', 10]],
    pantry: 'Вода для варки, соль по вкусу',
  },
  {
    id: 'buckwheat-peas',
    title: 'Гречка с горошком',
    summary: 'Горячее блюдо из крупы и горошка.',
    minutes: 25,
    servings: 2,
    equipment: 'Сито и кастрюля с крышкой',
    ingredients: [['buckwheat', 150], ['peas', 120], ['oil', 10]],
    waterPerServing: [150, 175],
    pantry: 'Соль по вкусу',
  },
  {
    id: 'buckwheat-fruit',
    title: 'Молочная гречка с сухофруктами',
    summary: 'Мягкая гречневая каша с молоком, курагой или изюмом.',
    minutes: 25,
    servings: 2,
    equipment: 'Сито, кастрюля с крышкой и ложка',
    ingredients: [['buckwheat', 120], ['milk', 240], ['fruit', 40]],
    waterPerServing: [120, 120],
    alternative: {
      id: 'oatmeal-fruit',
      title: 'Молочная овсянка с сухофруктами',
      summary: 'Овсяные хлопья на молоке с курагой или изюмом.',
      minutes: 15,
      equipment: 'Кастрюля и ложка',
      ingredients: [['oats', 80], ['milk', 400], ['fruit', 40]],
      waterPerServing: undefined,
    },
  },
  {
    id: 'salmon-pea-salad',
    title: 'Салат из горбуши и горошка',
    summary: 'Холодный салат из консервов. Плита не нужна.',
    minutes: 10,
    servings: 2,
    equipment: 'Миска, вилка и ложка',
    ingredients: [['salmon', 150], ['peas', 120], ['oil', 10]],
    alternative: {
      id: 'salmon-corn-salad',
      title: 'Салат из горбуши и кукурузы',
      ingredients: [['salmon', 150], ['corn', 120], ['oil', 10]],
    },
  },
];
