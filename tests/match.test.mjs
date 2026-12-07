import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boxes, recipes } from '../src/data.mjs';
import { findNearestRecipe, getRecipeMatches } from '../src/match.mjs';

function available(inventory) {
  return getRecipeMatches(recipes, inventory).filter(match => match.available).map(match => match.recipe.id);
}

test('each box offers at least two dishes and only its own meat or fish recipes', () => {
  assert.deepEqual(available(Object.fromEntries(boxes.beef.items)), ['buckwheat-beef', 'pasta-beef', 'buckwheat-peas', 'buckwheat-fruit']);
  assert.deepEqual(available(Object.fromEntries(boxes.fish.items)), ['pasta-salmon', 'buckwheat-peas', 'buckwheat-fruit', 'salmon-pea-salad']);
});

test('the last whole serving fits exactly, and a gram below it is shown as a shortfall', () => {
  const box = Object.fromEntries(boxes.fish.items);
  assert(available({ ...box, salmon: 150 }).includes('pasta-salmon'));
  const fish = box => getRecipeMatches(recipes, box).find(item => item.recipe.id === 'pasta-salmon');
  assert.equal(fish({ ...box, salmon: 149 }).recipe.servings, 1);
  assert.equal(fish({ ...box, salmon: 75 }).available, true);
  const match = fish({ ...box, salmon: 74 });
  assert.equal(match.available, false);
  assert.deepEqual(match.missing, [{ id: 'salmon', amount: 1, required: 75 }]);
});

test('the closest incomplete recipe prefers a small shortfall', () => {
  const matches = getRecipeMatches(recipes, { buckwheat: 150, beef: 99 });
  assert.equal(findNearestRecipe(matches).recipe.id, 'buckwheat-beef');
  assert.deepEqual(available({}), []);
});

test('a nearest dish uses the inventory, and 100 grams of beef makes a single serving', () => {
  assert.equal(findNearestRecipe(getRecipeMatches(recipes, { salmon: 200 })).recipe.id, 'salmon-pea-salad');
  assert.equal(findNearestRecipe(getRecipeMatches(recipes, { milk: 1000, fruit: 150 })).recipe.id, 'buckwheat-fruit');
  assert.equal(findNearestRecipe(getRecipeMatches(recipes, {})), undefined);
  const [match] = getRecipeMatches(recipes, { buckwheat: 800, beef: 100 });
  assert.ok(match.available);
  assert.deepEqual(match.recipe.ingredients, [['buckwheat', 75], ['beef', 100]]);
});

test('a substitution keeps one card per dish and chooses the version with more complete portions', () => {
  const box = Object.fromEntries(boxes.fish.items);
  assert.deepEqual(available({ ...box, buckwheat: 0, peas: 0, oats: 80, corn: 120 }), ['oatmeal-fruit', 'salmon-corn-salad']);
  assert(available({ ...box, oats: 80, corn: 120 }).includes('buckwheat-fruit'));
  assert(available({ ...box, oats: 80, corn: 120 }).includes('salmon-pea-salad'));
  assert.deepEqual(available({ ...box, buckwheat: 60, peas: 60, oats: 80, corn: 120 }),
    ['pasta-salmon', 'oatmeal-fruit', 'salmon-corn-salad']);
  const porridge = getRecipeMatches(recipes, { oats: 40, milk: 200, fruit: 20 }).find(match => match.recipe.id === 'oatmeal-fruit');
  assert.equal(porridge.recipe.servings, 1);
  assert.deepEqual(porridge.recipe.ingredients, [['oats', 40], ['milk', 200], ['fruit', 20]]);
});
