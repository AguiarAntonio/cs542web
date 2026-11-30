export type RecipeNutrition = {
    calories: number | string | null
    sugar: number | string | null
    carbs: number | string | null
    cholesterol: number | string | null
    fiber: number | string | null
    fats: number | string | null
    protein: number | string | null
    vitamins: number | string | null
    estimated: boolean | null
}

type NutritionField = Exclude<keyof RecipeNutrition, 'estimated'>

export const nutritionFields: {field: NutritionField; label: string}[] = [
    {field: 'calories', label: 'Calories'},
    {field: 'sugar', label: 'Sugar'},
    {field: 'carbs', label: 'Carbohydrates'},
    {field: 'cholesterol', label: 'Cholesterol'},
    {field: 'fiber', label: 'Fiber'},
    {field: 'fats', label: 'Fat'},
    {field: 'protein', label: 'Protein'},
    {field: 'vitamins', label: 'Vitamins'}
]

export const fetchRecipeNutrition = async (recipeId: number, signal: AbortSignal): Promise<RecipeNutrition[]> => {
    const response = await fetch(`http://localhost:5000/api/recipeNutritionByID/${recipeId}`, {signal})
    if (!response.ok) {
        throw new Error('Could not load nutrition information.')
    }

    return await response.json() as RecipeNutrition[]
}