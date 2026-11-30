const isPlaceholderStep = (step) =>
    typeof step === 'string' && /^step\s*#?\s*\d+\s*[:.)-]?$/i.test(step.trim());

export const cleanRecipeSteps = (recipes) => recipes.map((recipe) => {
    if (typeof recipe.steps === 'string') {
        return {
            ...recipe,
            steps: recipe.steps
                .split(/\r?\n/)
                .filter((step) => !isPlaceholderStep(step))
                .join('\n')
        };
    }

    if (Array.isArray(recipe.steps)) {
        return {
            ...recipe,
            steps: recipe.steps.filter((step) => !isPlaceholderStep(step))
        };
    }

    return recipe;
});