export function portionRecipe(recipe, servings) {
  if (servings === recipe.servings) return recipe;
  const ratio = servings / recipe.servings;
  return { ...recipe, servings, ingredients: recipe.ingredients.map(([id, amount]) => [id, amount * ratio]) };
}

export function missingIngredients(recipe, inventory) {
  const missing = [];
  for (const [id, amount] of recipe.ingredients) {
    const deficit = amount - (inventory[id] ?? 0);
    if (deficit > 0) missing.push({ id, amount: deficit, required: amount });
  }
  return missing;
}

export function recipeVersions(base) {
  if (!base.alternative) return [base];
  const { alternative, ...original } = base;
  return [original, { ...original, ...alternative, variantOf: original.id }];
}

function matchRecipe(base, inventory) {
  const overlap = base.ingredients.some(([id]) => inventory[id] > 0);
  const fits = Math.min(base.servings, ...base.ingredients.map(([id, amount]) =>
    Math.floor((inventory[id] ?? 0) * base.servings / amount)));
  const recipe = portionRecipe(base, overlap ? Math.max(1, fits) : base.servings);
  const missing = missingIngredients(recipe, inventory);
  return { recipe, overlap, missing, available: fits > 0 };
}

export function getRecipeMatches(recipes, inventory) {
  return recipes.map(base => {
    if (!base.alternative) return matchRecipe(base, inventory);
    const versions = recipeVersions(base).map(recipe => matchRecipe(recipe, inventory));
    const available = versions.filter(match => match.available)
      .sort((first, second) => second.recipe.servings - first.recipe.servings);
    return available[0] ?? findNearestRecipe(versions) ?? versions[0];
  });
}

export function findNearestRecipe(matches) {
  let nearest;
  let nearestScore = Infinity;

  for (const match of matches) {
    if (!match.overlap) continue;
    const fractions = match.missing.reduce((sum, item) => sum + item.amount / item.required, 0);
    const score = match.missing.length + fractions / (match.recipe.ingredients.length + 1);
    if (score < nearestScore) {
      nearest = match;
      nearestScore = score;
    }
  }

  return nearest;
}
