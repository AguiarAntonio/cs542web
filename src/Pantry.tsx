import {useEffect, useRef, useState} from 'react'
import './Home.css'
import RecipeNutritionSection from './components/RecipeNutritionSection'
import {getRecipeSteps} from './utils/recipeSteps'
import {fetchRecipeNutrition, type RecipeNutrition} from './utils/recipeNutrition'

type Ingredient = {
    ing_id: number
    name: string
    recipe_id?: number | null
}

type RecipeSummary = {
    recipe_id: number
    name: string
}

type PossibleRecipe = RecipeSummary & {
    percentage_available: number
}

type Recipe = RecipeSummary & {
    steps?: unknown
    cover_image?: unknown
    description?: unknown
    [field: string]: unknown
}

type RecipeComponent = {
    name: string
    unitname: string | null
    display_format_short?: string | null
    display_format_long?: string | null
    qnt: number | string | null
    recipe_id?: number | null
    substitutions?: RecipeSubstitution[]
}

type RecipeSubstitution = {
    name: string
    unitname: string | null
    display_format_short?: string | null
    display_format_long?: string | null
    qnt: number | string | null
    recipe_id?: number | null
}

const formatQuantity = (quantity: number | string) => {
    const text = String(quantity).trim()
    if (!text.includes('.')) {
        return text
    }

    return text.replace(/0+$/, '').replace(/\.$/, '')
}

const formatRecipeValue = (value: unknown): string => {
    if (value == null || value === '') {
        return 'Not provided'
    }

    if (Array.isArray(value)) {
        return value.map(formatRecipeValue).join(', ')
    }

    if (typeof value === 'object') {
        return JSON.stringify(value) ?? String(value)
    }

    return String(value)
}

const formatRecipeLabel = (field: string) => {
    if (field.toLowerCase().replace(/[^a-z0-9]/g, '') === 'yieldtext') {
        return 'Yield'
    }

    return field
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
}

const normalizeRecipeField = (field: string) => field.toLowerCase().replace(/[^a-z0-9]/g, '')
const hasIdentifierToken = (field: string) => field
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .split(/[^a-zA-Z0-9]+/)
    .some((part) => part.toLowerCase() === 'id')

const getRecipeInformation = (recipe: Recipe) => {
    const hasYieldText = Object.entries(recipe).some(([field, value]) =>
        normalizeRecipeField(field) === 'yieldtext' && value != null && value !== ''
    )

    return Object.entries(recipe).filter(([field, value]) => {
        const normalizedField = normalizeRecipeField(field)
        return !hasIdentifierToken(field)
            && !['originalurl', 'name', 'steps', 'coverimage', 'description'].includes(normalizedField)
            && !(normalizedField === 'servings' && hasYieldText)
            && value != null
            && value !== ''
    })
}

const fetchRecipeById = async (recipeId: number, signal: AbortSignal): Promise<Recipe> => {
    const response = await fetch(`http://localhost:5000/api/recipeByID/${recipeId}`, {signal})
    if (!response.ok) {
        throw new Error('Could not load this recipe.')
    }

    const recipes = await response.json() as Recipe[]
    const fullRecipe = recipes.find((recipe) => Number(recipe.recipe_id) === recipeId)
    if (!fullRecipe) {
        throw new Error('Could not load this recipe.')
    }

    return fullRecipe
}

const fetchRecipeComponents = async (recipeId: number, signal: AbortSignal): Promise<RecipeComponent[]> => {
    const response = await fetch(`http://localhost:5000/api/recipeComponentsByID/${recipeId}`, {signal})
    if (!response.ok) {
        throw new Error('Could not load this recipe’s ingredients.')
    }

    return await response.json() as RecipeComponent[]
}

const pantryStorageKey = 'whats-cooking-pantry'

function loadPantryIngredients(): Ingredient[] {
    try {
        const savedIngredients = localStorage.getItem(pantryStorageKey)
        if (!savedIngredients) {
            return []
        }

        const parsedIngredients: unknown = JSON.parse(savedIngredients)
        if (!Array.isArray(parsedIngredients)) {
            return []
        }

        return parsedIngredients.filter((ingredient): ingredient is Ingredient =>
            typeof ingredient?.ing_id === 'number' && typeof ingredient?.name === 'string'
        )
    } catch {
        return []
    }
}

function Pantry() {
    const [ingredients, setIngredients] = useState<Ingredient[]>([])
    const [pantryIngredients, setPantryIngredients] = useState<Ingredient[]>(loadPantryIngredients)
    const [possibleRecipes, setPossibleRecipes] = useState<PossibleRecipe[]>([])
    const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null)
    const [recipeComponents, setRecipeComponents] = useState<RecipeComponent[]>([])
    const [recipeNutrition, setRecipeNutrition] = useState<RecipeNutrition[]>([])
    const [loadingRecipe, setLoadingRecipe] = useState(false)
    const [loadingRecipeComponents, setLoadingRecipeComponents] = useState(false)
    const [loadingRecipeNutrition, setLoadingRecipeNutrition] = useState(false)
    const [recipeError, setRecipeError] = useState('')
    const [recipeComponentsError, setRecipeComponentsError] = useState('')
    const [recipeNutritionError, setRecipeNutritionError] = useState('')
    const [imageFailed, setImageFailed] = useState(false)
    const [loadingIngredients, setLoadingIngredients] = useState(true)
    const [loadingPossibleRecipes, setLoadingPossibleRecipes] = useState(false)
    const [ingredientsError, setIngredientsError] = useState('')
    const [possibleRecipesError, setPossibleRecipesError] = useState('')
    const [searchText, setSearchText] = useState('')
    const [pantryFeedback, setPantryFeedback] = useState('')
    const recipeRequest = useRef<AbortController | null>(null)

    useEffect(() => () => recipeRequest.current?.abort(), [])

    useEffect(() => {
        try {
            localStorage.setItem(pantryStorageKey, JSON.stringify(pantryIngredients))
        } catch {
            // Keep the pantry usable for this visit if browser storage is unavailable.
        }
    }, [pantryIngredients])

    useEffect(() => {
        const controller = new AbortController()

        const loadIngredients = async () => {
            try {
                const response = await fetch('http://localhost:5000/api/ingredients', {
                    signal: controller.signal
                })
                if (!response.ok) {
                    throw new Error('Could not load the ingredient list.')
                }

                setIngredients(await response.json() as Ingredient[])
            } catch (error) {
                if (!controller.signal.aborted) {
                    setIngredientsError(error instanceof Error ? error.message : 'Could not load the ingredient list.')
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoadingIngredients(false)
                }
            }
        }

        void loadIngredients()
        return () => controller.abort()
    }, [])

    useEffect(() => {
        const ingredientIds = pantryIngredients.map((ingredient) => ingredient.ing_id)
        if (ingredientIds.length === 0) {
            setPossibleRecipes([])
            setLoadingPossibleRecipes(false)
            setPossibleRecipesError('')
            return
        }

        const controller = new AbortController()
        const loadPossibleRecipes = async () => {
            setLoadingPossibleRecipes(true)
            setPossibleRecipesError('')
            try {
                const response = await fetch(
                    `http://localhost:5000/api/recipeInPantryPercentage?ids=${encodeURIComponent(ingredientIds.join(','))}`,
                    {signal: controller.signal}
                )
                if (!response.ok) {
                    throw new Error('Could not find recipes matching your pantry.')
                }

                setPossibleRecipes(await response.json() as PossibleRecipe[])
            } catch (error) {
                if (!controller.signal.aborted) {
                    setPossibleRecipesError(error instanceof Error ? error.message : 'Could not find recipes matching your pantry.')
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoadingPossibleRecipes(false)
                }
            }
        }

        void loadPossibleRecipes()
        return () => controller.abort()
    }, [pantryIngredients])

    const search = searchText.trim().toLocaleLowerCase()
    const filteredIngredients = ingredients.filter((ingredient) => ingredient.name.toLocaleLowerCase().includes(search))
    const getMatchingRecipe = (ingredient: Ingredient): RecipeSummary | null => {
        const catalogIngredient = ingredients.find((item) => item.ing_id === ingredient.ing_id)
        const recipeId = catalogIngredient ? catalogIngredient.recipe_id : ingredient.recipe_id
        if (typeof recipeId !== 'number' || !Number.isSafeInteger(recipeId) || recipeId <= 0) {
            return null
        }

        return {recipe_id: recipeId, name: catalogIngredient?.name ?? ingredient.name}
    }
    const addIngredient = (ingredient: Ingredient) => {
        setPantryIngredients((currentIngredients) => {
            if (currentIngredients.some((item) => item.ing_id === ingredient.ing_id)) {
                return currentIngredients
            }
            return [...currentIngredients, ingredient].sort((first, second) => first.name.localeCompare(second.name))
        })
        setPantryFeedback(`${ingredient.name} added to your pantry.`)
    }
    const removeIngredient = (ingredientId: number) => {
        setPantryIngredients((currentIngredients) => currentIngredients.filter((ingredient) => ingredient.ing_id !== ingredientId))
    }
    const showRecipeDetails = async (recipe: RecipeSummary) => {
        recipeRequest.current?.abort()
        const controller = new AbortController()
        recipeRequest.current = controller
        setSelectedRecipe({...recipe})
        setRecipeComponents([])
        setRecipeNutrition([])
        setLoadingRecipe(true)
        setLoadingRecipeComponents(true)
        setLoadingRecipeNutrition(true)
        setRecipeError('')
        setRecipeComponentsError('')
        setRecipeNutritionError('')
        setImageFailed(false)

        const [recipeResult, componentsResult, nutritionResult] = await Promise.allSettled([
            fetchRecipeById(recipe.recipe_id, controller.signal),
            fetchRecipeComponents(recipe.recipe_id, controller.signal),
            fetchRecipeNutrition(recipe.recipe_id, controller.signal)
        ])

        if (!controller.signal.aborted) {
            if (recipeResult.status === 'fulfilled') {
                setSelectedRecipe(recipeResult.value)
            } else {
                setRecipeError(recipeResult.reason instanceof Error ? recipeResult.reason.message : 'Could not load this recipe.')
            }

            if (componentsResult.status === 'fulfilled') {
                setRecipeComponents(componentsResult.value)
            } else {
                setRecipeComponentsError(componentsResult.reason instanceof Error
                    ? componentsResult.reason.message
                    : 'Could not load this recipe’s ingredients.')
            }

            if (nutritionResult.status === 'fulfilled') {
                setRecipeNutrition(nutritionResult.value)
            } else {
                setRecipeNutritionError(nutritionResult.reason instanceof Error
                    ? nutritionResult.reason.message
                    : 'Could not load nutrition information.')
            }

            setLoadingRecipe(false)
            setLoadingRecipeComponents(false)
            setLoadingRecipeNutrition(false)
        }

        if (recipeRequest.current === controller) {
            recipeRequest.current = null
        }
    }

    const recipeSteps = getRecipeSteps(selectedRecipe?.steps)
    const recipeInformation = selectedRecipe ? getRecipeInformation(selectedRecipe) : []
    const coverImage = typeof selectedRecipe?.cover_image === 'string' ? selectedRecipe.cover_image.trim() : ''
    const recipeDescription = typeof selectedRecipe?.description === 'string' ? selectedRecipe.description.trim() : ''

    return (
        <section className="pantry-page">
            <header className="page-heading">
                <p className="eyebrow">A LITTLE MORE ORGANIZED</p>
                <h1>Your pantry, at a glance.</h1>
                <p className="page-description">Add ingredients from the recipe collection to keep track of what you have.</p>
            </header>

            <div className="pantry-layout">
                <section className="pantry-card panel" aria-labelledby="pantry-catalog-title">
                    <div className="pantry-list-heading">
                        <div>
                            <p className="eyebrow">INGREDIENT LIBRARY</p>
                            <h2 id="pantry-catalog-title">Find ingredients</h2>
                        </div>
                        <span className="pantry-catalog-count" aria-live="polite">
                            {filteredIngredients.length} {filteredIngredients.length === 1 ? 'ingredient' : 'ingredients'}
                        </span>
                    </div>

                    <p className="pantry-card-description">Search the recipe collection, then add ingredients one at a time.</p>

                    <label className="pantry-label" htmlFor="ingredient-search">Search ingredients</label>
                    <div className="pantry-search-field">
                        <span aria-hidden="true">⌕</span>
                        <input
                            id="ingredient-search"
                            type="search"
                            value={searchText}
                            onChange={(event) => setSearchText(event.target.value)}
                            placeholder="Try ‘tom’ for tomato…"
                            autoComplete="off"
                        />
                    </div>

                    {ingredientsError && <p className="state-message error-message" role="alert">{ingredientsError}</p>}
                    {pantryFeedback && <p className="state-message" role="status">{pantryFeedback}</p>}
                    {loadingIngredients ? (
                        <p className="state-message">Loading ingredients…</p>
                    ) : filteredIngredients.length > 0 ? (
                        <ul className="pantry-items-list" aria-label="Available ingredients">
                            {filteredIngredients.map((ingredient) => {
                                const isInPantry = pantryIngredients.some((item) => item.ing_id === ingredient.ing_id)
                                const matchingRecipe = getMatchingRecipe(ingredient)
                                return (
                                    <li key={ingredient.ing_id}>
                                        <span className="pantry-item-mark" aria-hidden="true">✳</span>
                                        {matchingRecipe ? (
                                            <button
                                                type="button"
                                                className="pantry-recipe-link pantry-item-name"
                                                onClick={() => void showRecipeDetails(matchingRecipe)}
                                                aria-label={`View recipe for ${ingredient.name}`}
                                                aria-pressed={selectedRecipe?.recipe_id === matchingRecipe.recipe_id}
                                            >
                                                <span>{ingredient.name}</span>
                                                <span className="pantry-recipe-badge" aria-hidden="true">Recipe ↗</span>
                                            </button>
                                        ) : (
                                            <span className="pantry-item-name">{ingredient.name}</span>
                                        )}
                                        <button
                                            type="button"
                                            className="pantry-action-button"
                                            onClick={() => addIngredient(ingredient)}
                                            disabled={isInPantry}
                                            aria-label={isInPantry ? `${ingredient.name} is already in your pantry` : `Add ${ingredient.name} to your pantry`}
                                        >
                                            {isInPantry ? 'Added' : '＋ Add'}
                                        </button>
                                    </li>
                                )
                            })}
                        </ul>
                    ) : (
                        <div className="pantry-list-empty">
                            <span className="pantry-illustration" aria-hidden="true">✳</span>
                            <p>{searchText.trim() ? 'No ingredients match your search.' : 'No ingredients are available yet.'}</p>
                        </div>
                    )}
                </section>

                <section className="pantry-card panel" aria-labelledby="my-pantry-title">
                    <div className="pantry-list-heading">
                        <div>
                            <p className="eyebrow">WHAT YOU HAVE</p>
                            <h2 id="my-pantry-title">My pantry</h2>
                        </div>
                        <span className="pantry-catalog-count" aria-live="polite">
                            {pantryIngredients.length} {pantryIngredients.length === 1 ? 'ingredient' : 'ingredients'}
                        </span>
                    </div>

                    <p className="pantry-card-description">Your list is saved in this browser and isn’t sent to the database.</p>

                    {pantryIngredients.length > 0 ? (
                        <ul className="pantry-items-list" aria-label="Ingredients in my pantry">
                            {pantryIngredients.map((ingredient) => {
                                const matchingRecipe = getMatchingRecipe(ingredient)
                                return (
                                    <li key={ingredient.ing_id}>
                                        <span className="pantry-item-mark" aria-hidden="true">✳</span>
                                        {matchingRecipe ? (
                                            <button
                                                type="button"
                                                className="pantry-recipe-link pantry-item-name"
                                                onClick={() => void showRecipeDetails(matchingRecipe)}
                                                aria-label={`View recipe for ${ingredient.name}`}
                                                aria-pressed={selectedRecipe?.recipe_id === matchingRecipe.recipe_id}
                                            >
                                                <span>{ingredient.name}</span>
                                                <span className="pantry-recipe-badge" aria-hidden="true">Recipe ↗</span>
                                            </button>
                                        ) : (
                                            <span className="pantry-item-name">{ingredient.name}</span>
                                        )}
                                        <button
                                            type="button"
                                            className="pantry-action-button pantry-remove-button"
                                            onClick={() => removeIngredient(ingredient.ing_id)}
                                            aria-label={`Remove ${ingredient.name} from your pantry`}
                                        >
                                            Remove
                                        </button>
                                    </li>
                                )
                            })}
                        </ul>
                    ) : (
                        <div className="pantry-list-empty">
                            <span className="pantry-illustration" aria-hidden="true">✳</span>
                            <p>Your pantry list is empty. Add an ingredient from the list to get started.</p>
                        </div>
                    )}
                </section>
            </div>

            <div className="recipe-layout pantry-recipe-layout">
                <section className="pantry-card panel possible-recipes" aria-labelledby="possible-recipes-title">
                    <div className="pantry-list-heading">
                        <div>
                            <p className="eyebrow">READY TO COOK</p>
                            <h2 id="possible-recipes-title">Recipes 50%+ stocked</h2>
                        </div>
                        <span className="pantry-catalog-count" aria-live="polite">
                            {possibleRecipes.length} {possibleRecipes.length === 1 ? 'recipe' : 'recipes'}
                        </span>
                    </div>

                    {possibleRecipesError && <p className="state-message error-message" role="alert">{possibleRecipesError}</p>}
                    {loadingPossibleRecipes ? (
                        <p className="state-message" role="status">Finding recipes that match your pantry…</p>
                    ) : possibleRecipes.length > 0 ? (
                        <ul className="possible-recipes-list" aria-label="Recipes with at least 50% of ingredients available">
                            {possibleRecipes.map((recipe) => (
                                <li key={recipe.recipe_id}>
                                    <button
                                        type="button"
                                        className={`recipe-card ${selectedRecipe?.recipe_id === recipe.recipe_id ? 'selected' : ''}`}
                                        onClick={() => void showRecipeDetails(recipe)}
                                        aria-pressed={selectedRecipe?.recipe_id === recipe.recipe_id}
                                    >
                                        <span className="recipe-card-mark" aria-hidden="true">✳</span>
                                        <span className="recipe-card-name">{recipe.name}</span>
                                        <span className="recipe-card-percentage">
                                            {recipe.percentage_available.toLocaleString(undefined, {maximumFractionDigits: 2})}%
                                        </span>
                                        <span className="recipe-card-arrow" aria-hidden="true">↗</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="pantry-list-empty">
                            <span className="pantry-illustration" aria-hidden="true">✳</span>
                            <p>{pantryIngredients.length === 0
                                ? 'Add ingredients to your pantry to see recipes you can make.'
                                : 'No recipes have at least 50% of their ingredients in your pantry yet.'}</p>
                        </div>
                    )}
                </section>

                {selectedRecipe ? (
                    <section className="recipe-details panel" aria-labelledby="selected-pantry-recipe-title">
                        <div className="detail-title">
                            <p className="eyebrow">LET'S MAKE THIS</p>
                            <h2 id="selected-pantry-recipe-title">{selectedRecipe.name}</h2>
                        </div>
                        {recipeError && <p className="state-message error-message" role="alert">{recipeError}</p>}
                        {recipeDescription && <p className="recipe-description">{recipeDescription}</p>}
                        {coverImage && !imageFailed ? (
                            <img
                                className="recipe-cover"
                                src={coverImage}
                                alt={`${selectedRecipe.name} recipe`}
                                onError={() => setImageFailed(true)}
                            />
                        ) : (
                            <p className="recipe-cover-fallback" role="status">
                                {imageFailed ? 'This recipe image could not be loaded.' : 'No recipe image available.'}
                            </p>
                        )}
                        <div className="detail-section">
                            <h3><span aria-hidden="true">✳</span> Ingredients</h3>
                            {loadingRecipeComponents ? (
                                <p className="state-message" role="status">Gathering ingredients…</p>
                            ) : recipeComponentsError ? (
                                <p className="state-message error-message" role="alert">{recipeComponentsError}</p>
                            ) : recipeComponents.length > 0 ? (
                                <ul className="ingredient-list">
                                    {recipeComponents.map((component, index) => {
                                        const recipeId = component.recipe_id
                                        const substitutions = component.substitutions ?? []
                                        return (
                                            <li key={`${component.name}-${index}`}>
                                                <div className="ingredient-main">
                                                    {recipeId != null ? (
                                                        <button
                                                            type="button"
                                                            className="ingredient-recipe-link"
                                                            onClick={() => void showRecipeDetails({recipe_id: recipeId, name: component.name})}
                                                            aria-label={`View recipe for ${component.name}`}
                                                        >
                                                            {component.name}<span aria-hidden="true"> ↗</span>
                                                        </button>
                                                    ) : (
                                                        <span>{component.name}</span>
                                                    )}
                                                    {substitutions.length > 0 && (
                                                        <details className="ingredient-substitutions">
                                                            <summary>Substitutions ({substitutions.length})</summary>
                                                            <ul className="ingredient-substitutions-list">
                                                                {substitutions.map((substitution, substitutionIndex) => (
                                                                    <li key={`${substitution.name}-${substitutionIndex}`}>
                                                                        {substitution.recipe_id != null ? (
                                                                            <button
                                                                                type="button"
                                                                                className="ingredient-recipe-link"
                                                                                onClick={() => void showRecipeDetails({recipe_id: substitution.recipe_id!, name: substitution.name})}
                                                                            >
                                                                                {substitution.name}<span aria-hidden="true"> ↗</span>
                                                                            </button>
                                                                        ) : (
                                                                            <span>{substitution.name}</span>
                                                                        )}
                                                                        <span className="ingredient-quantity">
                                                                            {substitution.qnt != null && `${formatQuantity(substitution.qnt)} `}
                                                                            {substitution.unitname && (
                                                                                <>
                                                                                    <span className="ingredient-unit-long">{substitution.display_format_long || substitution.unitname}</span>
                                                                                    <span className="ingredient-unit-short">{substitution.display_format_short || substitution.unitname}</span>
                                                                                </>
                                                                            )}
                                                                        </span>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </details>
                                                    )}
                                                </div>
                                                <span className="ingredient-quantity">
                                                    {component.qnt != null && `${formatQuantity(component.qnt)} `}
                                                    {component.unitname && (
                                                        <>
                                                            <span className="ingredient-unit-long">{component.display_format_long || component.unitname}</span>
                                                            <span className="ingredient-unit-short">{component.display_format_short || component.unitname}</span>
                                                        </>
                                                    )}
                                                </span>
                                            </li>
                                        )
                                    })}
                                </ul>
                            ) : (
                                <p className="state-message">No ingredients found.</p>
                            )}
                        </div>
                        <div className="detail-section steps-section">
                            <h3><span aria-hidden="true">↗</span> Preparation</h3>
                            {recipeSteps.length > 0 ? (
                                <ol className="steps-list">
                                    {recipeSteps.map((step, index) => <li key={index}><span>{step}</span></li>)}
                                </ol>
                            ) : (
                                <p className="state-message">
                                    {loadingRecipe ? 'Loading preparation steps…' : 'No preparation steps found.'}
                                </p>
                            )}
                        </div>
                        {recipeInformation.length > 0 && (
                            <div className="detail-section recipe-information-section">
                                <h3><span aria-hidden="true">✦</span> Recipe at a glance</h3>
                                <dl className="recipe-information-list">
                                    {recipeInformation.map(([field, value]) => (
                                        <div key={field}>
                                            <dt>{formatRecipeLabel(field)}</dt>
                                            <dd>{formatRecipeValue(value)}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>
                        )}
                        <RecipeNutritionSection
                            nutrition={recipeNutrition}
                            loading={loadingRecipeNutrition}
                            error={recipeNutritionError}
                        />
                    </section>
                ) : (
                    <aside className="detail-placeholder panel">
                        <span className="placeholder-icon" aria-hidden="true">♡</span>
                        <h2>A recipe worth making</h2>
                        <p>Choose a recipe you can make to see its ingredients and instructions.</p>
                    </aside>
                )}
            </div>
        </section>
    )
}

export default Pantry