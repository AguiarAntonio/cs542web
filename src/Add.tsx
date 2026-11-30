import {useEffect, useState} from 'react'
import type {FormEvent} from 'react'
import {useNavigate} from 'react-router-dom'
import './Home.css'
import './Add.css'

type IngredientDraft = {
    name: string
    quantity: string
    unit_name: string
}

type RecipeForm = {
    name: string
    description: string
    prepTime: string
    cookTime: string
    servings: string
    yieldAmount: string
    yieldText: string
    steps: string
}

type SavedRecipe = {
    recipe_id: number
    name: string
    new_ingredients_added: number
}

const emptyForm: RecipeForm = {
    name: '',
    description: '',
    prepTime: '',
    cookTime: '',
    servings: '',
    yieldAmount: '',
    yieldText: '',
    steps: ''
}

const emptyIngredient: IngredientDraft = {name: '', quantity: '', unit_name: ''}

function Add() {
    const navigate = useNavigate()
    const [form, setForm] = useState<RecipeForm>(emptyForm)
    const [ingredients, setIngredients] = useState<IngredientDraft[]>([{...emptyIngredient}])
    const [units, setUnits] = useState<string[]>([])
    const [unitError, setUnitError] = useState('')
    const [submitError, setSubmitError] = useState('')
    const [savedRecipe, setSavedRecipe] = useState<SavedRecipe | null>(null)
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        const controller = new AbortController()

        const loadUnits = async () => {
            try {
                const response = await fetch('http://localhost:5000/api/recipeUnits', {signal: controller.signal})
                if (!response.ok) {
                    throw new Error('Measurement units could not be loaded.')
                }
                setUnits(await response.json() as string[])
            } catch (error) {
                if (!controller.signal.aborted) {
                    setUnitError(error instanceof Error ? error.message : 'Measurement units could not be loaded.')
                }
            }
        }

        void loadUnits()
        return () => controller.abort()
    }, [])

    const updateForm = (field: keyof RecipeForm, value: string) => {
        setForm((previous) => ({...previous, [field]: value}))
        setSubmitError('')
        setSavedRecipe(null)
    }

    const updateIngredient = (index: number, field: keyof IngredientDraft, value: string) => {
        setIngredients((previous) => previous.map((ingredient, ingredientIndex) =>
            ingredientIndex === index ? {...ingredient, [field]: value} : ingredient
        ))
        setSubmitError('')
        setSavedRecipe(null)
    }

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setSaving(true)
        setSubmitError('')
        setSavedRecipe(null)

        try {
            const response = await fetch('http://localhost:5000/api/recipes', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    name: form.name,
                    description: form.description,
                    prep_time_min: form.prepTime,
                    cook_time_min: form.cookTime,
                    servings: form.servings,
                    yield: form.yieldAmount,
                    yield_text: form.yieldText,
                    steps: form.steps,
                    ingredients
                })
            })
            const result = await response.json().catch(() => null) as (SavedRecipe & {error?: string}) | null
            if (!response.ok) {
                throw new Error(result?.error ?? 'The recipe could not be saved.')
            }
            if (!result) {
                throw new Error('The server returned an invalid response.')
            }

            setSavedRecipe(result)
        } catch (error) {
            setSubmitError(error instanceof Error ? error.message : 'The recipe could not be saved.')
        } finally {
            setSaving(false)
        }
    }

    const startAnotherRecipe = () => {
        setForm(emptyForm)
        setIngredients([{...emptyIngredient}])
        setSavedRecipe(null)
        setSubmitError('')
    }

    return (
        <section className="add-page">
            <header className="page-heading">
                <p className="eyebrow">Your kitchen, your recipes</p>
                <h1>Add a recipe</h1>
                <p className="page-description">
                    Save a recipe with its ingredients and instructions. New ingredient names are added to the shared catalog automatically.
                </p>
            </header>

            <form className="add-form" onSubmit={handleSubmit}>
                <section className="add-form-section" aria-labelledby="recipe-information-heading">
                    <div className="add-section-heading">
                        <span className="add-section-number" aria-hidden="true">01</span>
                        <div>
                            <h2 id="recipe-information-heading">Recipe information</h2>
                            <p>Start with the details people will see when they open your recipe.</p>
                        </div>
                    </div>

                    <div className="add-field-grid">
                        <label className="add-field add-field-wide" htmlFor="recipe-name">
                            <span>Recipe name <span aria-hidden="true">*</span></span>
                            <input id="recipe-name" name="name" value={form.name} onChange={(event) => updateForm('name', event.target.value)} required maxLength={200} />
                        </label>
                        <label className="add-field add-field-wide" htmlFor="recipe-description">
                            <span>Description</span>
                            <textarea id="recipe-description" name="description" value={form.description} onChange={(event) => updateForm('description', event.target.value)} rows={3} />
                        </label>
                        <label className="add-field" htmlFor="recipe-prep-time">
                            <span>Prep time (minutes)</span>
                            <input id="recipe-prep-time" name="prep_time_min" type="number" min="0" step="1" value={form.prepTime} onChange={(event) => updateForm('prepTime', event.target.value)} />
                        </label>
                        <label className="add-field" htmlFor="recipe-cook-time">
                            <span>Cook time (minutes)</span>
                            <input id="recipe-cook-time" name="cook_time_min" type="number" min="0" step="1" value={form.cookTime} onChange={(event) => updateForm('cookTime', event.target.value)} />
                        </label>
                        <label className="add-field" htmlFor="recipe-servings">
                            <span>Servings</span>
                            <input id="recipe-servings" name="servings" type="number" min="1" step="1" value={form.servings} onChange={(event) => updateForm('servings', event.target.value)} />
                        </label>
                        <label className="add-field" htmlFor="recipe-yield-amount">
                            <span>Yield amount</span>
                            <input id="recipe-yield-amount" name="yield" type="number" min="0.0000001" step="any" value={form.yieldAmount} onChange={(event) => updateForm('yieldAmount', event.target.value)} />
                        </label>
                        <label className="add-field" htmlFor="recipe-yield-text">
                            <span>Yield text</span>
                            <input id="recipe-yield-text" name="yield_text" value={form.yieldText} onChange={(event) => updateForm('yieldText', event.target.value)} maxLength={200} placeholder="e.g. 1 large loaf" />
                        </label>
                        <label className="add-field add-field-wide" htmlFor="recipe-steps">
                            <span>Preparation steps</span>
                            <textarea id="recipe-steps" name="steps" value={form.steps} onChange={(event) => updateForm('steps', event.target.value)} rows={6} placeholder="Write one instruction per line." />
                        </label>
                    </div>
                </section>

                <section className="add-form-section" aria-labelledby="recipe-ingredients-heading">
                    <div className="add-section-heading">
                        <span className="add-section-number" aria-hidden="true">02</span>
                        <div>
                            <h2 id="recipe-ingredients-heading">Ingredients</h2>
                            <p>Choose a measurement unit when you have one. Ingredient names not already in the catalog will be added for you.</p>
                        </div>
                    </div>

                    {unitError && <p className="add-inline-note" role="status">{unitError} You can still add ingredients without a unit.</p>}
                    <div className="add-ingredients-list">
                        {ingredients.map((ingredient, index) => (
                            <div className="add-ingredient-row" key={index}>
                                <label className="add-field" htmlFor={`ingredient-name-${index}`}>
                                    <span>Ingredient {index + 1}</span>
                                    <input id={`ingredient-name-${index}`} value={ingredient.name} onChange={(event) => updateIngredient(index, 'name', event.target.value)} required maxLength={200} placeholder="e.g. ripe tomatoes" />
                                </label>
                                <label className="add-field" htmlFor={`ingredient-quantity-${index}`}>
                                    <span>Quantity</span>
                                    <input id={`ingredient-quantity-${index}`} type="number" min="0.0000001" step="any" value={ingredient.quantity} onChange={(event) => updateIngredient(index, 'quantity', event.target.value)} placeholder="Optional" />
                                </label>
                                <label className="add-field" htmlFor={`ingredient-unit-${index}`}>
                                    <span>Unit</span>
                                    <select id={`ingredient-unit-${index}`} value={ingredient.unit_name} onChange={(event) => updateIngredient(index, 'unit_name', event.target.value)}>
                                        <option value="">No unit</option>
                                        {units.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                                    </select>
                                </label>
                                <button
                                    className="add-remove-ingredient"
                                    type="button"
                                    onClick={() => {
                                        setIngredients((previous) => previous.filter((_, ingredientIndex) => ingredientIndex !== index))
                                        setSubmitError('')
                                    }}
                                    disabled={ingredients.length === 1}
                                    aria-label={`Remove ingredient ${index + 1}`}
                                >
                                    Remove
                                </button>
                            </div>
                        ))}
                    </div>
                    {ingredients.length < 50 && (
                        <button className="add-secondary-button" type="button" onClick={() => {
                            setIngredients((previous) => [...previous, {...emptyIngredient}])
                            setSubmitError('')
                        }}>
                            <span aria-hidden="true">＋</span> Add another ingredient
                        </button>
                    )}
                </section>

                {submitError && <p className="add-message add-message-error" role="alert">{submitError}</p>}
                {savedRecipe && (
                    <div className="add-message add-message-success" role="status">
                        <div>
                            <strong>{savedRecipe.name} was saved.</strong>
                            <span>{savedRecipe.new_ingredients_added} new {savedRecipe.new_ingredients_added === 1 ? 'ingredient was' : 'ingredients were'} added to the catalog.</span>
                        </div>
                        <div className="add-success-actions">
                            <button type="button" className="add-secondary-button" onClick={() => navigate('/', {state: {recipeId: savedRecipe.recipe_id}})}>View recipe</button>
                            <button type="button" className="add-secondary-button" onClick={startAnotherRecipe}>Add another</button>
                        </div>
                    </div>
                )}

                <div className="add-form-actions">
                    <p>Fields marked with * are required.</p>
                    <button className="add-submit-button" type="submit" disabled={saving}>
                        {saving ? 'Saving recipe…' : 'Save recipe'}
                    </button>
                </div>
            </form>
        </section>
    )
}

export default Add