const optionalText = (value, label, maxLength) => {
    if (value == null || value === '') {
        return null;
    }
    if (typeof value !== 'string') {
        throw new Error(`${label} must be text.`);
    }

    const text = value.trim();
    if (!text) {
        return null;
    }
    if (text.length > maxLength) {
        throw new Error(`${label} must be ${maxLength} characters or fewer.`);
    }

    return text;
};

const optionalInteger = (value, label, minimum) => {
    if (value == null || value === '' || (typeof value === 'string' && !value.trim())) {
        return null;
    }
    if (typeof value !== 'number' && typeof value !== 'string') {
        throw new Error(`${label} must be a whole number of at least ${minimum}.`);
    }

    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < minimum) {
        throw new Error(`${label} must be a whole number of at least ${minimum}.`);
    }

    return number;
};

const optionalPositiveDecimal = (value, label) => {
    if (value == null || value === '' || (typeof value === 'string' && !value.trim())) {
        return null;
    }
    if (typeof value !== 'number' && typeof value !== 'string') {
        throw new Error(`${label} must be a positive number.`);
    }

    const text = String(value).trim();
    const number = Number(text);
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) || !Number.isFinite(number) || number <= 0) {
        throw new Error(`${label} must be a positive number.`);
    }

    return text;
};

export const parseNewRecipeInput = (body) => {
    if (body == null || typeof body !== 'object' || Array.isArray(body)) {
        throw new Error('Recipe information is required.');
    }

    const name = optionalText(body.name, 'Recipe name', 200);
    if (!name) {
        throw new Error('Recipe name is required.');
    }

    if (!Array.isArray(body.ingredients) || body.ingredients.length === 0 || body.ingredients.length > 50) {
        throw new Error('Add between 1 and 50 ingredients.');
    }

    const ingredients = body.ingredients.map((ingredient) => {
        if (ingredient == null || typeof ingredient !== 'object' || Array.isArray(ingredient)) {
            throw new Error('Each ingredient must include a name.');
        }

        const ingredientName = optionalText(ingredient.name, 'Ingredient name', 200);
        if (!ingredientName) {
            throw new Error('Every ingredient needs a name.');
        }

        return {
            name: ingredientName,
            quantity: optionalPositiveDecimal(ingredient.quantity, `Quantity for ${ingredientName}`),
            unitName: optionalText(ingredient.unit_name, `Unit for ${ingredientName}`, 80)
        };
    });

    return {
        name,
        description: optionalText(body.description, 'Description', 10000),
        cookTimeMin: optionalInteger(body.cook_time_min, 'Cook time', 0),
        prepTimeMin: optionalInteger(body.prep_time_min, 'Prep time', 0),
        servings: optionalInteger(body.servings, 'Servings', 1),
        yieldAmount: optionalPositiveDecimal(body.yield, 'Yield'),
        yieldText: optionalText(body.yield_text, 'Yield text', 200),
        coverImage: null,
        steps: optionalText(body.steps, 'Preparation steps', 20000),
        ingredients
    };
};