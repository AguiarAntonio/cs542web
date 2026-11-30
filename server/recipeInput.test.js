import assert from 'node:assert/strict';
import test from 'node:test';
import { parseNewRecipeInput } from './recipeInput.js';

test('normalizes recipe details and ingredient rows for the API', () => {
    const recipe = parseNewRecipeInput({
        name: '  Tomato Soup  ',
        cook_time_min: '25',
        servings: '4',
        yield: '1.5',
        ingredients: [{ name: '  Tomato  ', quantity: '2', unit_name: 'piece' }]
    });

    assert.equal(recipe.name, 'Tomato Soup');
    assert.equal(recipe.cookTimeMin, 25);
    assert.equal(recipe.servings, 4);
    assert.equal(recipe.yieldAmount, '1.5');
    assert.equal(recipe.coverImage, null);
    assert.deepEqual(recipe.ingredients, [{ name: 'Tomato', quantity: '2', unitName: 'piece' }]);
});

test('rejects recipes without ingredients and quantities that violate the database constraint', () => {
    assert.throws(() => parseNewRecipeInput({ name: 'Soup', ingredients: [] }), /between 1 and 50/);
    assert.throws(() => parseNewRecipeInput({
        name: 'Soup',
        ingredients: [{ name: 'Tomato', quantity: '0' }]
    }), /positive number/);
});

test('rejects invalid whole-number recipe fields', () => {
    assert.throws(() => parseNewRecipeInput({
        name: 'Soup',
        prep_time_min: '1.5',
        ingredients: [{ name: 'Tomato' }]
    }), /whole number/);
});