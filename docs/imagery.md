# Изображения «Из корзины»

## Сначала выбрать эталон

| Что создаём | Эталон из проекта | Что должно читаться |
| --- | --- | --- |
| Входной кадр | [Открывающая фотография](../assets/hero.webp) | Тёплый ужин и знакомые продукты. Оставить целое главное блюдо при обрезке до 1,8:1 на телефоне. |
| Фотография блюда | [Четыре блюда](../assets/recipes.webp) · [Каши и салаты](../assets/recipes-porridge-salads.webp) | Узнаваемый результат и цвет ингредиентов. Фото сверху или под небольшим углом, светлая керамика, ткань, формат 3:2. |
| Миниатюра продукта | [Восемь продуктов](../assets/products.webp) · [Хлопья и кукуруза](../assets/products-oats-corn.webp) | Один продукт крупным планом на светлом фоне, без брендов. Проверить узнаваемость в размере 34×45 px. |
| Действие при готовке | [Основные этапы](../assets/cooking-steps.webp) · [Финальные кадры](../assets/cooking-finish.webp) · [Каши и салаты по шагам](../assets/cooking-porridge-salads.webp) | Одно действие, одна посуда, нужные ингредиенты. Квадратный кадр читается на телефоне. |
| Спутник | [Стоит](../assets/companion.webp) · [Сидит](../assets/companion-seated.webp) · [Поднимается](../assets/companion-rising.webp) · [Корпус при ходьбе](../assets/companion-walk-body.webp) · [Рука](../assets/companion-walk-arm.webp) · [Стопа](../assets/companion-walk-foot.webp) | Мягкая акварельная фактура, заметные тёмные глаза и ягодный платок. Неподвижные позы и отдельные части для походки имеют прозрачный фон. |

## Промпт для блюд и шагов

Перед генерацией приложить файл или вырезку из нужной ячейки таблицы как визуальный эталон. Общий блок сохранять между сессиями. В квадратных скобках записывать конкретику для нового кадра.

```text
Warm analogue editorial food photography for the Russian cooking guide Iz Korziny.
Match the attached reference in colour, soft side window light and tactile grain.
Natural cream ceramics, moss-green enamel cookware, warm oatmeal linen, a restrained
berry-red woven stripe where appropriate. Soft shadows and believable food textures.
Subject: [dish, single ingredient, or exact cooking action]. Visible ingredients: [closed list].
Composition: [camera angle, cookware, hand and tool if the action needs them, crop].
Keep the main subject legible at [target size]. Keep the full action inside the crop.
No text, letters, labels, logos, watermark, extra food, unrealistic shine or saturated garnish.
```

- Для шага готовки добавить `Show only [action] in progress. A single unobstructed gesture. [liquid or ingredient] is visibly added to [vessel].` На финальном шаге назвать все ингредиенты и прямо запретить продукты из соседних рецептов. Для точных чисел используем подпись в интерфейсе.
- Для контактного листа задать точную сетку, порядок ячеек и отсутствие полей между ними. Проверить каждую ячейку отдельно и записать соответствие кадра шагу. При заметной ошибке переснять нужную ячейку с тем же эталоном.
- Сверить цвет, реквизит, состав и читаемость в реальном размере на узком экране. Рабочую версию хранить как WebP. Для спорной замены оставить прежний кадр и сравнить обе версии в браузере. Промпты и эталоны используют сгенерированные иллюстрации, указанные в «О проекте».

### Каши, салаты и продукты для замены

Кадры созданы встроенным ImageGen по таблицам-эталонам из этого проекта. Общий блок промптов и задания на ячейки приведены ниже. Слева направо, сверху вниз идёт порядок кадров в WebP.

```text
Warm analogue editorial food photography for the Russian cooking guide Iz Korziny.
Match reference soft side window light, warm believable food textures, cream stoneware,
oatmeal linen, restrained sage or ochre, soft shadows and tactile grain. No text,
labels, brands, watermark, framing borders or invented garnish. Reference is style only.
```

- [Каши и салаты](../assets/recipes-porridge-salads.webp). Сетка 2×2, каждая ячейка 3:2. Вид сверху, целая посуда с запасом для кадрирования. Молочная каша из гречки с курагой и изюмом, холодный салат из горбуши и зелёного горошка, молочная овсянка с курагой и изюмом, холодный салат из горбуши и жёлтой кукурузы.
- [Шаги готовки](../assets/cooking-porridge-salads.webp). Сетка 3×2, квадратные кадры. Молоко льётся в кастрюлю с гречкой, сухие хлопья сыплются в кастрюлю с молоком, сухофрукты добавляют в овсянку крупным планом, горбушу разбирают вилкой, горбушу смешивают с горошком, горбушу смешивают с кукурузой.
- [Добавление сухофруктов к гречке](../assets/cooking-buckwheat-fruit.webp). Один квадратный кадр по эталону шагов. Движение руки и освещение совпадают со сценой овсянки. В светлой миске видны крупные целые коричневые зёрна гречки, между ними немного молока. Рука добавляет нарезанную курагу и изюм. Без овсяных хлопьев.
- [Продукты](../assets/products-oats-corn.webp). Две ячейки 3:4 на кремовом фоне. Крупная горсть сухих хлопьев и сладкая кукуруза в неглубокой белой миске. Предметы целиком в кадре с одинаковым отступом.

## Промпт для спутника

```text
Draw exactly the same original tiny potato mascot as the attached reference.
A plump russet potato, expressive oval dark brown eyes with subtle ivory highlights,
a restrained smile, two stubby arms
and short feet. Berry-red woven neckerchief with two pale stripes, tied on its right.
Warm golden ochre watercolor and colored-pencil grain, adult editorial cookbook
margin illustration. Same palette, proportions, three-quarter view and lighting.
Pose: [standing with one arm raised / seated, one hand on its cheek /
half-rising, both feet planted and the body leaning forward].
Full silhouette with a slim transparent alpha margin. Eyes must read at 50 px tall.
No floor, opaque backdrop, text, or objects.
```

Корпус для походки рисуется без конечностей. Рука и короткая округлая стопа рисуются отдельными прозрачными деталями под тот же ракурс. На опоре стопа компенсирует смещение корпуса по направлению движения. Вторая слегка приподнимается, а корпус переносит вес к опорной стороне. Каждая рука работает в ритме противоположной стопы. Зеркальное отражение применяется к рисунку руки внутри плечевого крепления. Кисть слегка отстаёт от движения плеча. Цикл связан с пройденным расстоянием и затихает при остановке. Стойка использует те же корпус, руки и стопы.

Картофелина хранит своё место в документе. При прокрутке место может уйти за пределы окна. После паузы около 0,4 секунды она начинает идти при заметном смещении страницы или возвращается с того края, за которым осталась. Скорость возвращения зависит от размера рисунка и достигает примерно 35 px/с на телефоне. Если путь от края окна проходит у списка продуктов, спутник выбирает свободное место справа на широком экране или проходит вдоль левого края на телефоне. Спутник пропускает нажатия, а флажки, количество, открытый редактор и закреплённое действие отображаются выше. При смене экрана спутник входит справа. Смена шага готовки сохраняет его положение.

Страница может попросить спутника помахать или посмотреть на продукт (`react`) и показать короткую реплику над головой (`say`); реплики строятся только из данных приложения. Переменная CSS `--companion-top` задаёт высоту закреплённой шапки, чтобы спутник под неё не заходил.

В паузах спутник случайно выбирает действие из набора. Он может сесть, встать, оглянуться, помахать, подойти ближе, перейти на другую сторону или ненадолго уйти и вернуться. Для подъёма и посадки используется промежуточный рисунок. Кадры показываются по одному. В режиме готовки спутник спокойно садится. При уменьшенном движении он сразу занимает нужную позицию.

Веб-версия загружает шесть прозрачных WebP общим размером около 87 КиБ. CSS ведёт переходы неподвижных поз. `requestAnimationFrame()` перемещает спутника и задаёт положение стоп, корпуса и рук во время ходьбы. Настройку подъёма, опоры и входа с края сверили с Kimi K3.1 Pro Max. [CSS-анимации](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Animations/Using) · [Покадровый вызов браузера](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)

За ориентир по смене поз взяты питомцы Codex с прозрачным атласом кадров. Для браузера посмотрели `desksprite`, где персонаж переключается между ходьбой и спокойной позой. В проекте используются свои изображения и переходы. [Питомцы Codex](https://learn.chatgpt.com/docs/pets#upload-a-custom-pet) · [Hatch Pet](https://github.com/openai/skills/blob/main/skills/.curated/hatch-pet/references/codex-pet-contract.md) · [desksprite](https://github.com/welltilln/desksprite)

Для готового атласа персонажа подходит `sprite-pet`, у которого есть CSS- и Canvas-рендереры и адаптер формата Codex. Для непрерывного движения глаз, рук и ног подходит Rive: рисунок нужно подготовить слоями и связать с костями в редакторе, а сайт воспроизводит его через веб-рантайм. [sprite-pet](https://github.com/cixiangtao/sprite-pet) · [Возможности Rive](https://rive.app/features) · [Rive для веба на GitHub](https://github.com/rive-app/rive-wasm)
