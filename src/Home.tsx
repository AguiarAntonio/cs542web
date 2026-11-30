import './Home.css'
import { type ChangeEvent, useEffect, useState } from 'react'
import SearchBar from './SearchBar/SearchBar'

type Recipe = {
    recipe_id: number
    name: string
}

type Ingredient = {
    ing_id: number
    name: string
}

type Tag = {
    name: string
}

type Restriction = {
    name: string
    options: string[]
}

function Home() {
    // -------------------------
    // Recipe state
    // -------------------------

    const [id, setId] = useState(0)
    const [recipe, setRecipe] = useState<Recipe[]>([])
    const [loading, setLoading] = useState(true)



    // -------------------------
    // Search text
    // -------------------------
    const [searchText, setSearchText] = useState('')


    // -------------------------
    // Ingredient state
    // -------------------------

    const [ingredients, setIngredients] = useState<Ingredient[]>([])
    const [selectedIngredients, setSelectedIngredients] =
        useState<number[]>([])


    // -------------------------
    // Tag state
    // -------------------------

    const [tags, setTags] = useState<Tag[]>([])
    const [selectedTags, setSelectedTags] =
        useState<string[]>([])

    // -------------------------
    // Restrictions
    // -------------------------
    const [restrictions, setRestrictions] = useState<Restriction[]>([])
    const [selectedRestrictions, setSelectedRestrictions] =
        useState<Record<string, string[]>>({});


    // -------------------------
    // Get recipes by filter
    // -------------------------
    useEffect(() => {
        const params = new URLSearchParams()

        if (searchText.trim() !== '') {
            params.set('search', searchText)
        }

        if (selectedTags.length > 0) {
            params.set('tag', selectedTags.join(','))
        }

        console.log("filter Restrictions",selectedRestrictions)

        const restrictionsQuery = Object.values(selectedRestrictions)
            .map(values => values.join(','))
            .join(',');




        console.log(restrictionsQuery)


        if (restrictionsQuery.length > 0) {
            params.set(
                'restrictions',
                restrictionsQuery
            );
        }


        if (selectedIngredients.length > 0) {
            params.set(
                'ingredients',
                selectedIngredients.join(',')
            )
        }
        console.log(
            'Recipe filter query:',
            params.toString()
        )

        console.log(
            'Full URL:',
            `http://localhost:5000/api/recipeFilter?${params.toString()}`
        )
        fetch(
            `http://localhost:5000/api/recipeFilter?${params.toString()}`
        )
            .then(res => {
                if (!res.ok) {
                    throw new Error('Failed to fetch recipes')
                }

                return res.json()
            })
            .then((data: Recipe[]) => {
                setRecipe(data)
                setLoading(false)
            })
            .catch(error => {
                console.error(
                    'Error fetching recipes:',
                    error
                )
                setLoading(false)
            })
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
        fetch('http://localhost:5000/api/restrictions')
            .then(res => {
                if (!res.ok) {
                    throw new Error(
                        'Failed to fetch restrictions'
                    )
                }

                return res.json()
            })
            .then((data: { kind: string; array_agg: string[] }[]) => {
                console.log('Raw restrictions:', data)

                const formattedRestrictions: Restriction[] =
                    data.map(item => ({
                        name: item.kind,
                        options: item.array_agg,
                    }))

                console.log(
                    'Formatted restrictions:',
                    formattedRestrictions
                )

                setRestrictions(formattedRestrictions)
            })
            .catch(error => {
                console.error(
                    'Error fetching restrictions:',
                    error
                )
            })
    }, [])



    // -------------------------
    // Recipe ID
    // -------------------------

    const changeID = (
        e: ChangeEvent<HTMLInputElement>
    ) => {
        setId(Number(e.target.value))
    }

    const handleChangeID = (
        e: ChangeEvent<HTMLFormElement>
    ) => {
        e.preventDefault()

        console.log('Recipe ID:', id)
    }

    // -------------------------
    // Loading
    // -------------------------

    if (loading) {
        return <p>Loading...</p>
    }

    // -------------------------
    // UI
    // -------------------------

    return (

        <main className="home">
            <SearchBar
                searchText={searchText}
                setSearchText={setSearchText}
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

            <section className="recipe-section">
                <h1>Recipes</h1>

                <form
                    className="recipe-form"
                    onSubmit={handleChangeID}
                >
                    <label htmlFor="recipe-id">
                        Recipe ID
                    </label>

                    <input
                        type="number"
                        id="recipe-id"
                        name="recipe-id"
                        value={id}
                        onChange={changeID}
                    />

                    <button type="submit">
                        Submit
                    </button>
                </form>

                <div className="recipe-list">
                    <h2>Recipe list</h2>

                    {recipe.map(recipe => (
                        <div
                            className="recipe-item"
                            key={recipe.recipe_id}
                        >
                            <span>
                                {recipe.name}
                            </span>

                            <span>
                                #{recipe.recipe_id}
                            </span>
                        </div>
                    ))}
                </div>
            </section>


        </main>
    )
}

export default Home