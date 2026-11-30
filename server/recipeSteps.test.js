import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanRecipeSteps } from './recipeSteps.js';

test('removes Ajo blanco placeholder labels but preserves its directions', () => {
    const directions = [
        'Tip the bread into a bowl and pour over 350ml water. Leave to soak for 10 mins.',
        'Blend the ingredients together with 350ml water and 1 tsp salt.',
        'Let the soup cool in the fridge for 1 hr or so, then serve with a drizzle of oil and some black pepper.'
    ];
    const [recipe] = cleanRecipeSteps([{
        name: 'Ajo blanco',
        steps: `step 1\r\n${directions[0]}\r\n\r\nstep 2\r\n${directions[1]}\r\n\r\nstep 3\r\n${directions[2]}`
    }]);

    assert.deepEqual(recipe.steps.split(/\r?\n/).filter(Boolean), directions);
});

test('preserves actual directions that begin with a step number and supports arrays', () => {
    const [recipe] = cleanRecipeSteps([{
        steps: ['Step 1: Bake for 20 minutes.', 'step 2', 'Let cool before serving.']
    }]);

    assert.deepEqual(recipe.steps, ['Step 1: Bake for 20 minutes.', 'Let cool before serving.']);
});