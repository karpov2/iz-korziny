import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guides } from '../src/cooking.mjs';
import { recipes } from '../src/data.mjs';
import { recipeVersions } from '../src/match.mjs';

test('each recipe asks the cook to measure each basket ingredient once', () => {
  for (const recipe of recipes.flatMap(recipeVersions)) {
    const measured = guides[recipe.id].flatMap(step => step.ingredients).sort();
    assert.deepEqual(measured, recipe.ingredients.map(([id]) => id).sort(), recipe.id);
  }
});
