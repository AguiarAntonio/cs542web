import './Home.css'
import {useCallback, useEffect, useRef, useState } from 'react'
import {useLocation, useNavigate} from 'react-router-dom'
import SearchBar from './SearchBar/SearchBar'
import RecipeNutritionSection from './components/RecipeNutritionSection'
import {getRecipeSteps} from './utils/recipeSteps'
import {fetchRecipeNutrition, type RecipeNutrition} from './utils/recipeNutrition'


type Recipe = {
    name: string
    recipe_id: number
    steps?: string | string[] | null
    cover_image?: string | null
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

type Ingredient = {
    ing_id: number
    name: string
}

const formatQuantity = (quantity: number | string) => {
    const text = String(quantity).trim();
    if (!text.includes('.')) {
        return text;
    }

    return text.replace(/0+$/, '').replace(/\.$/, '');
}

const formatRecipeValue = (value: unknown): string => {
    if (value == null || value === '') {
        return 'Not provided';
    }

    if (Array.isArray(value)) {
        return value.map(formatRecipeValue).join(', ');
    }

    if (typeof value === 'object') {
        return JSON.stringify(value) ?? String(value);
    }

    return String(value);
}

const formatRecipeLabel = (field: string) => {
    if (field.toLowerCase().replace(/[^a-z0-9]/g, '') === 'yieldtext') {
        return 'Yield';
    }

    return field
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
};

const normalizeRecipeField = (field: string) => field.toLowerCase().replace(/[^a-z0-9]/g, '');
const hasIdentifierToken = (field: string) => field
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .split(/[^a-zA-Z0-9]+/)
    .some((part) => part.toLowerCase() === 'id');

const getRecipeInformation = (recipe: Recipe) => {
    const hasYieldText = Object.entries(recipe).some(([field, value]) =>
        normalizeRecipeField(field) === 'yieldtext' && value != null && value !== ''
    );

    return Object.entries(recipe).filter(([field, value]) => {
        const normalizedField = normalizeRecipeField(field);
        return !hasIdentifierToken(field)
            && !['originalurl', 'name', 'steps', 'coverimage', 'description'].includes(normalizedField)
            && !(normalizedField === 'servings' && hasYieldText)
            && value != null
            && value !== '';
    });
};

const fetchRecipeById = async (recipeId: number, signal: AbortSignal): Promise<Recipe> => {
    const response = await fetch(`http://localhost:5000/api/recipeByID/${recipeId}`, {signal});
    if (!response.ok) {
        throw new Error('Unable to find the selected recipe.');
    }

    const recipes = await response.json() as Recipe[];
    const fullRecipe = recipes.find((item) => Number(item.recipe_id) === recipeId);
    if (!fullRecipe) {
        throw new Error('Unable to find the selected recipe.');
    }

    return fullRecipe;
};

type Tag = {
    name: string
}

type Restriction = {
    name: string
    options: string[]
}

function Home() {
    const location = useLocation()
    const navigate = useNavigate()
    const navigationRecipe = location.state as { recipeId?: unknown } | null
    const navigationRecipeId = Number(navigationRecipe?.recipeId)
    const requestedRecipeId = Number.isSafeInteger(navigationRecipeId) && navigationRecipeId > 0
        ? navigationRecipeId
        : null

    const [recipes, setRecipes] = useState<Recipe[]>([])
    const [loadingRecipes, setLoadingRecipes] = useState(true)
    const [recipeSearchError, setRecipeSearchError] = useState('')
    const [searchText, setSearchText] = useState('')
    const [ingredients, setIngredients] = useState<Ingredient[]>([])
    const [selectedIngredients, setSelectedIngredients] = useState<number[]>([])
    const [tags, setTags] = useState<Tag[]>([])
    const [selectedTags, setSelectedTags] = useState<string[]>([])
    const [restrictions, setRestrictions] = useState<Restriction[]>([])
    const [selectedRestrictions, setSelectedRestrictions] = useState<Record<string, string[]>>({})
    const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null)
    const [recipeComponents, setRecipeComponents] = useState<RecipeComponent[]>([])
    const [recipeNutrition, setRecipeNutrition] = useState<RecipeNutrition[]>([])
    const [loadingDetails, setLoadingDetails] = useState(false)
    const [loadingNutrition, setLoadingNutrition] = useState(false)
    const [detailsError, setDetailsError] = useState('')
    const [nutritionError, setNutritionError] = useState('')
    const [imageFailed, setImageFailed] = useState(false)
    const detailRequest = useRef<AbortController | null>(null)

    useEffect(() => {
        const controller = new AbortController()
        const timeoutId = window.setTimeout(async () => {
            const params = new URLSearchParams()
            const trimmedSearch = searchText.trim()
            const selectedRestrictionNames = Object.values(selectedRestrictions).flat()

            if (trimmedSearch) {
                params.set('search', trimmedSearch)
            }
            if (selectedTags.length > 0) {
                params.set('tag', selectedTags.join(','))
            }
            if (selectedRestrictionNames.length > 0) {
                params.set('restrictions', selectedRestrictionNames.join(','))
            }
            if (selectedIngredients.length > 0) {
                params.set('ingredients', selectedIngredients.join(','))
            }

            setLoadingRecipes(true)
            setRecipeSearchError('')

            try {
                const response = await fetch(`http://localhost:5000/api/recipeFilter?${params.toString()}`, {
                    signal: controller.signal
                })
                if (!response.ok) {
                    throw new Error('Unable to search recipes')
                }

                const data: Recipe[] = await response.json()
                setRecipes(data)
            } catch (error) {
                if (!controller.signal.aborted) {
                    console.error('Error filtering recipes:', error)
                    setRecipeSearchError('Could not load recipes. Please try again.')
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoadingRecipes(false)
                }
            }
        }, 250)

        return () => {
            window.clearTimeout(timeoutId)
            controller.abort()
        }
    }, [searchText, selectedTags, selectedIngredients, selectedRestrictions])

    // -------------------------
    // Get ingredients
    // -------------------------

    useEffect(() => {
        fetch('http://localhost:5000/api/RawIngredient')
            .then(res => {
                if (!res.ok) {
                    throw new Error('Failed to fetch ingredients')
                }

                return res.json()
            })
            .then((data: Ingredient[]) => {
                setIngredients(data)
            })
            .catch(error => {
                console.error(
                    'Error fetching ingredients:',
                    error
                )
            })
    }, [])



    // -------------------------
    // Get tags
    // -------------------------
    useEffect(() => {
        fetch('http://localhost:5000/api/tags')
            .then(res => {
                if (!res.ok) {
                    throw new Error('Failed to fetch Tags')
                }

                return res.json()
            })

            .then((data: { tag: string }[]) => {
                const formattedTags: Tag[] = data.map(item => ({
                    name: item.tag,
                }))

                setTags(formattedTags)
            })
            .catch(error => {
                console.error(
                    'Error fetching Tags:',
                    error
                )
            })
    }, [])

    // -------------------------
    // Get restrictions
    // -------------------------
    useEffect(() => {
        const controller = new AbortController()
        fetch('http://localhost:5000/api/restrictions', {signal: controller.signal})
            .then(res => {
                if (!res.ok) {
                    throw new Error('Failed to fetch restrictions')
                }
                return res.json()
            })
            .then((data: { kind: string; array_agg: string[] }[]) => {
                setRestrictions(data.map(item => ({name: item.kind, options: item.array_agg})))
            })
            .catch(error => {
                if (!controller.signal.aborted) {
                    console.error('Error fetching restrictions:', error)
                }
            })
        return () => controller.abort()
    }, [])

    const handleSearchTextChange = (value: string) => {
        detailRequest.current?.abort();
        detailRequest.current = null;
        setSelectedRecipe(null);
        setImageFailed(false);
        setRecipeComponents([]);
        setRecipeNutrition([]);
        setLoadingDetails(false);
        setLoadingNutrition(false);
        setDetailsError('');
        setNutritionError('');
        setSearchText(value)
    }

    const showRecipeDetails = useCallback(async (selected: Pick<Recipe, 'recipe_id' | 'name'>) => {
        detailRequest.current?.abort();
        const controller = new AbortController();
        detailRequest.current = controller;
        setSelectedRecipe(selected);
        setImageFailed(false);
        setRecipeComponents([]);
        setRecipeNutrition([]);
        setLoadingDetails(true);
        setLoadingNutrition(true);
        setDetailsError('');
        setNutritionError('');

        const [recipeResult, componentsResult, nutritionResult] = await Promise.allSettled([
            fetchRecipeById(selected.recipe_id, controller.signal),
            (async () => {
                const response = await fetch(`http://localhost:5000/api/recipeComponentsByID/${selected.recipe_id}`, {
                    signal: controller.signal
                });
                if (!response.ok) {
                    throw new Error('Could not load ingredients. Please try again.');
                }
                return await response.json() as RecipeComponent[];
            })(),
            fetchRecipeNutrition(selected.recipe_id, controller.signal)
        ]);

        if (!controller.signal.aborted) {
            if (recipeResult.status === 'fulfilled') {
                setSelectedRecipe(recipeResult.value)
            } else {
                console.error('Error fetching selected recipe:', recipeResult.reason)
                setDetailsError('Could not load this recipe. Please try again.')
            }

            if (componentsResult.status === 'fulfilled') {
                setRecipeComponents(componentsResult.value);
            } else {
                console.error('Error fetching recipe details:', componentsResult.reason);
                setDetailsError('Could not load ingredients. Please try again.');
            }

            if (nutritionResult.status === 'fulfilled') {
                setRecipeNutrition(nutritionResult.value);
            } else {
                console.error('Error fetching recipe nutrition:', nutritionResult.reason);
                setNutritionError('Could not load nutrition information. Please try again.');
            }

            setLoadingDetails(false);
            setLoadingNutrition(false);
        }
    }, [])

    const handleRecipeClick = (selected: Pick<Recipe, 'recipe_id' | 'name'>) => {
        void showRecipeDetails(selected)
    }

    useEffect(() => {
        if (requestedRecipeId === null) {
            return
        }

        const controller = new AbortController()
        const loadRequestedRecipe = async () => {
            try {
                const requestedRecipe = await fetchRecipeById(requestedRecipeId, controller.signal)
                if (!controller.signal.aborted) {
                    void showRecipeDetails(requestedRecipe)
                    navigate(location.pathname, {replace: true, state: null})
                }
            } catch (error) {
                if (!controller.signal.aborted) {
                    setRecipeSearchError(error instanceof Error ? error.message : 'Unable to open the selected recipe.')
                    navigate(location.pathname, {replace: true, state: null})
                }
            }
        }

        void loadRequestedRecipe()
        return () => controller.abort()
    }, [location.pathname, navigate, requestedRecipeId, showRecipeDetails])

    const recipeSteps = getRecipeSteps(selectedRecipe?.steps)
    const recipeInformation = selectedRecipe ? getRecipeInformation(selectedRecipe) : [];
    const coverImage = typeof selectedRecipe?.cover_image === 'string' ? selectedRecipe.cover_image.trim() : '';
    const recipeDescription = typeof selectedRecipe?.description === 'string' ? selectedRecipe.description.trim() : '';
    // -------------------------
    // UI
    // -------------------------

    return (
        <main className="home-page">
            <header className="page-heading">
                <p className="eyebrow">A LITTLE INSPIRATION FOR YOUR TABLE</p>
                <h1>Find your next favorite.</h1>
                <p className="page-description">Search the recipe collection and discover something delicious to make.</p>
            </header>

            <section className="home-filter-panel" aria-label="Search and filter recipes">
                <div className="section-heading">
                    <div>
                        <p className="eyebrow">MAKE IT YOURS</p>
                        <h2>Search and filter</h2>
                    </div>
                </div>
                <SearchBar
                    searchText={searchText}
                    onSearchTextChange={handleSearchTextChange}
                    ingredients={ingredients}
                    selectedIngredients={selectedIngredients}
                    setSelectedIngredients={setSelectedIngredients}
                    tags={tags}
                    selectedTags={selectedTags}
                    setSelectedTags={setSelectedTags}
                    restrictions={restrictions}
                    selectedRestrictions={selectedRestrictions}
                    setSelectedRestrictions={setSelectedRestrictions}
                />
            </section>

            <div className="recipe-layout">
                <section className="recipe-results panel" aria-labelledby="recipe-list-title">
                    <div className="section-heading">
                        <div>
                            <p className="eyebrow">THE COLLECTION</p>
                            <h2 id="recipe-list-title">Recipes</h2>
                        </div>
                        {recipes.length > 0 && <span className="result-count">{recipes.length} found</span>}
                    </div>
                    {loadingRecipes ? (
                        <p className="state-message" role="status">Looking for recipes...</p>
                    ) : recipeSearchError ? (
                        <p className="state-message error-message" role="alert">{recipeSearchError}</p>
                    ) : recipes.length > 0 ? (
                        <div className="recipe-list">
                            {recipes.map((item) => (
                                <button
                                    className={`recipe-card ${selectedRecipe?.recipe_id === item.recipe_id ? 'selected' : ''}`}
                                    key={item.recipe_id}
                                    type="button"
                                    onClick={() => handleRecipeClick(item)}
                                    aria-pressed={selectedRecipe?.recipe_id === item.recipe_id}
                                >
                                    <span className="recipe-card-mark" aria-hidden="true">✳</span>
                                    <span className="recipe-card-name">{item.name}</span>
                                    <span className="recipe-card-arrow" aria-hidden="true">↗</span>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="empty-results">
                            <span className="empty-illustration" aria-hidden="true">✿</span>
                            <p>No recipes match the selected filters.</p>
                        </div>
                    )}
                </section>

                {selectedRecipe ? (
                    <section className="recipe-details panel" aria-labelledby="selected-recipe-title">
                        <div className="detail-title">
                            <p className="eyebrow">LET'S MAKE THIS</p>
                            <h2 id="selected-recipe-title">{selectedRecipe.name}</h2>
                        </div>
                        {recipeDescription && (
                            <p className="recipe-description">{recipeDescription}</p>
                        )}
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
                            {loadingDetails ? (
                                <p className="state-message" role="status">Gathering ingredients...</p>
                            ) : detailsError ? (
                                <p className="state-message error-message" role="alert">{detailsError}</p>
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
                                                            onClick={() => handleRecipeClick({recipe_id: recipeId, name: component.name})}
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
                                                                                onClick={() => handleRecipeClick({recipe_id: substitution.recipe_id!, name: substitution.name})}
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
                                    {recipeSteps.map((step, index) => (
                                        <li key={index}><span>{step}</span></li>
                                    ))}
                                </ol>
                            ) : (
                                <p className="state-message">No preparation steps found.</p>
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
                            loading={loadingNutrition}
                            error={nutritionError}
                        />
                    </section>
                ) : (
                    <aside className="detail-placeholder panel">
                        <span className="placeholder-icon" aria-hidden="true">♡</span>
                        <h2>A recipe worth making</h2>
                        <p>Choose a recipe from the collection to see its ingredients and instructions.</p>
                    </aside>
                )}
            </div>
        </main>
    )
}

export default Home