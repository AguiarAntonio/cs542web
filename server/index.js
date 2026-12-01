import express from 'express';
import pg from 'pg';
import cors from 'cors';
import dotenv from 'dotenv';
import process from 'node:process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanRecipeSteps } from './recipeSteps.js';
import { parseNewRecipeInput } from './recipeInput.js';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: resolve(projectRoot, '.env') });

const app = express();
const { Pool } = pg

app.use(cors({ origin: 'http://localhost:5173'}))
app.use(express.json());

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
    throw new Error('DATABASE_URL is required. Copy .env.example to .env and configure it.');
}

const ssl = {
    rejectUnauthorized: true,
    ...(process.env.DATABASE_SSL_CA && {
        ca: readFileSync(resolve(projectRoot, process.env.DATABASE_SSL_CA), 'utf8')
    })
};

const pool = new Pool({
    connectionString: databaseUrl,
    ssl,
    connectionTimeoutMillis: 10000,
});

const PORT = Number(process.env.PORT ?? 5000);

app.get("/api/recipe", async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM recipe");
        res.json(cleanRecipeSteps(result.rows));
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});

app.get("/api/recipeByID/:id", async (req, res) => {


    try {
        const {id} = req.params;
        console.log(id);

        const sql = `SELECT *
                     FROM recipe
                     WHERE Recipe_ID = $1`;

        const result = await pool.query(sql, [id]);


        res.json(cleanRecipeSteps(result.rows));
        console.log(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }

})

app.get("/api/recipeNutritionByID/:id", async (req, res) => {
    try {
        const {id} = req.params;
        const result = await pool.query(
            `SELECT n.calories,
                    n.sugar,
                    n.carbs,
                    n.cholesterol,
                    n.fiber,
                    n.fats,
                    n.protein,
                    n.vitamins,
                    rn.estimated
             FROM recipe r
             JOIN recipenutrition rn ON rn.recipe_id = r.recipe_id
             JOIN nutrition n ON n.nutrition_id = rn.nutrition_id
             WHERE r.recipe_id = $1
             ORDER BY n.nutrition_id`,
            [id]
        );
        console.log(result.rows);
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});

app.get("/api/recipeByName/:name", async (req, res) => {


    try {
        const {name} = req.params;
        const searchName = name.trim();
        if (!searchName) {
            return res.json([]);
        }

        const sql = `SELECT *
                     FROM recipe
                     WHERE STRPOS(LOWER(name), LOWER($1)) > 0
                     ORDER BY name ASC`;

        const result = await pool.query(sql, [searchName]);

        //console.log(result.rows);
        res.json(cleanRecipeSteps(result.rows));
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }

})
// Get Recipes
// ---------------------------------------------------------------------
app.get("/api/recipeMetaByID/:id", async (req, res) => {
    try {
        const ids = req.query.ids.split(",");
        const result = await pool.query(
            `SELECT * FROM recipe WHERE Recipe_ID = ANY($1)`,
            [ids]
        );
        res.json(cleanRecipeSteps(result.rows));
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});

app.get("/api/recipeComponentsByID/:id", async (req, res) => {
    try {
        const result = await pool.query(
            `WITH named_components AS (
                 SELECT component.recipe_id,
                        component.display_order,
                        component.sub_order_num,
                        component.unitname,
                        COALESCE(NULLIF(unit.display_format_short, ''), component.unitname) AS display_format_short,
                        COALESCE(NULLIF(unit.display_format_long, ''), component.unitname) AS display_format_long,
                        component.qnt,
                        COALESCE(subrecipe.name, ingredient_name.name) AS name,
                        subrecipe.recipe_id AS linked_recipe_id
                 FROM components component
                 JOIN ingredients ingredient ON ingredient.ing_id = component.ing_id
                 LEFT JOIN units unit ON unit.unit_name = component.unitname
                 LEFT JOIN LATERAL (
                     SELECT recipe.recipe_id, recipe.name
                     FROM recipe
                     WHERE recipe.ingredient_id = ingredient.ing_id
                     ORDER BY recipe.recipe_id ASC
                     LIMIT 1
                 ) subrecipe ON TRUE
                 LEFT JOIN LATERAL (
                     SELECT MIN(raw_ingredients_names.name) AS name
                     FROM raw_ingredients_names
                     WHERE raw_ingredients_names.ing_id = ingredient.ing_id
                 ) ingredient_name ON TRUE
                 WHERE component.recipe_id = $1
             )
             SELECT main.name,
                    main.unitname,
                    main.display_format_short,
                    main.display_format_long,
                    main.qnt,
                    main.linked_recipe_id AS recipe_id,
                    COALESCE((
                        SELECT JSON_AGG(
                            JSON_BUILD_OBJECT(
                                'name', alternative.name,
                                'unitname', alternative.unitname,
                                'display_format_short', alternative.display_format_short,
                                'display_format_long', alternative.display_format_long,
                                'qnt', alternative.qnt,
                                'recipe_id', alternative.linked_recipe_id
                            ) ORDER BY alternative.sub_order_num
                        )
                        FROM named_components alternative
                        WHERE alternative.display_order = main.display_order
                          AND alternative.sub_order_num > 1
                          AND alternative.name IS NOT NULL
                    ), '[]'::json) AS substitutions
             FROM named_components main
             WHERE COALESCE(main.sub_order_num, 1) = 1
               AND main.name IS NOT NULL
             ORDER BY main.display_order ASC`,
            [req.params.id]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});
// ---------------------------------------------------------------------



// List all Ingredients
// ---------------------------------------------------------------------

app.get("/api/RawIngredient", async (req, res) => {
    try {
        console.log("Start /api/RawIngredient");
        const result = await pool.query(
            `SELECT DISTINCT ON (ing_id) ing_id, name FROM raw_ingredients_names`
        );
        res.json(result.rows);
        console.log(result.rows);
        console.log("Start /api/RawIngredient");
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});


// ---------------------------------------------------------------------

// Filters and Search
// ---------------------------------------------------------------------
//show all Tags, the app should make a drop-down of check boxes
app.get("/api/tags", async (req, res) => {
    try {
        console.log("Start /api/tags");
        const result = await pool.query(
            `SELECT DISTINCT tag FROM recipetags ORDER BY tag ASC`,
            [],
        );
        res.json(result.rows);
        console.log(result.rows);
        console.log("End /api/tags");
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});



//show all Restrictions, the app should make a drop-down of check boxes for each kind
app.get("/api/restrictions", async (req, res) => {
    try {
        console.log("Start /api/restrictions");
        const result = await pool.query(
            `SELECT restriction.kind, ARRAY_AGG(restriction.name) 
                FROM restriction 
                GROUP BY restriction.kind 
                ORDER BY restriction.kind ASC`,
            [],
        );
        res.json(result.rows);
        console.log(result.rows);
        console.log("End /api/restrictions");
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});





app.get("/api/recipeFilter", async (req, res) => {
    try {
        console.log("Start /api/recipeFilter");
        const searchText = req.query.search || "";
        const tags = req.query.tag ? req.query.tag.split(",") : null;
        const restrictions = req.query.restrictions ? req.query.restrictions.split(",") : null;
        const ingredients = req.query.ingredients
            ? req.query.ingredients.split(",").map(Number)
            : null;
        console.log(searchText);
        console.log(tags);
        console.log(restrictions);
        console.log(ingredients);
        const result = await pool.query(
            `SELECT R.*
             FROM recipe R
             WHERE
                 (
                     $1::text[] IS NULL
                     OR EXISTS (
                         SELECT 1
                         FROM recipetags T
                         WHERE T.recipe_id = R.recipe_id
                         AND T.tag = ANY($1::text[])
                     )
                 )
                 AND (
                     $2::text IS NULL
                     OR R.name ILIKE '%' || $2::text || '%'
                 )
                AND (
                    $4::int[] IS NULL
                    OR EXISTS (
                        SELECT 1
                        FROM components C
                        WHERE C.recipe_id = R.recipe_id AND C.ing_id = ANY($4::int[])
                 )
                 )
                 AND (
                     $3::text[] IS NULL
                     OR NOT EXISTS (
                         SELECT 1
                         FROM components C
                         JOIN ingredient_conflict IC
                             ON C.ing_id = IC.ing_id
                         WHERE C.recipe_id = R.recipe_id
                         AND IC.restriction = ANY($3::text[])
                     )
                 )
             ORDER BY R.name ASC`,
            [tags,"%"+searchText+"%",restrictions,ingredients],
        );
        res.json(cleanRecipeSteps(result.rows));
        console.log("End /api/recipeFilter");
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});

// ---------------------------------------------------------------------


// pantry stuff
// ---------------------------------------------------------------------
app.get("/api/pantryNames", async (_req, res) => {
    try {
        const result = await pool.query(
            `SELECT DISTINCT pantry_name
             FROM pantry_has
             ORDER BY pantry_name ASC`
        );
        res.json(result.rows.map((row) => row.pantry_name));
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});

app.get("/api/ingredients", async (req, res) => {
    try {
        const searchText = typeof req.query.search === 'string' ? req.query.search.trim() : '';
        const result = await pool.query(
            `WITH listed_ingredients AS (
                 SELECT ing_id, MIN(name) AS name
                 FROM raw_ingredients_names
                 WHERE $1::text IS NULL OR STRPOS(LOWER(name), LOWER($1)) > 0
                 GROUP BY ing_id
             )
             SELECT listed_ingredients.ing_id,
                    listed_ingredients.name,
                    recipe_match.recipe_id
             FROM listed_ingredients
             LEFT JOIN LATERAL (
                 SELECT recipe.recipe_id
                 FROM recipe
                 WHERE recipe.ingredient_id = listed_ingredients.ing_id
                    OR LOWER(BTRIM(recipe.name)) = LOWER(BTRIM(listed_ingredients.name))
                 ORDER BY CASE WHEN recipe.ingredient_id = listed_ingredients.ing_id THEN 0 ELSE 1 END,
                          recipe.recipe_id ASC
                 LIMIT 1
             ) recipe_match ON TRUE
             ORDER BY listed_ingredients.name ASC`,
            [searchText || null]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});

app.get("/api/recipeUnits", async (_req, res) => {
    try {
        const result = await pool.query(
            `SELECT unit_name
             FROM units
             ORDER BY unit_name ASC`
        );
        res.json(result.rows.map((row) => row.unit_name));
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Unable to load measurement units." });
    }
});

app.post("/api/recipes", async (req, res) => {
    let recipeInput;
    try {
        recipeInput = parseNewRecipeInput(req.body);
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }

    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query("BEGIN");
        transactionStarted = true;

        const requestedUnits = [...new Set(recipeInput.ingredients
            .map((ingredient) => ingredient.unitName)
            .filter(Boolean))];
        if (requestedUnits.length > 0) {
            const units = await client.query(
                `SELECT unit_name
                 FROM units
                 WHERE unit_name = ANY($1::text[])`,
                [requestedUnits]
            );
            const validUnits = new Set(units.rows.map((row) => row.unit_name));
            const invalidUnit = requestedUnits.find((unit) => !validUnits.has(unit));
            if (invalidUnit) {
                const error = new Error(`Unknown measurement unit: ${invalidUnit}.`);
                error.statusCode = 400;
                throw error;
            }
        }

        await client.query("LOCK TABLE raw_ingredients_names IN SHARE ROW EXCLUSIVE MODE");

        const ingredientNames = [...new Map(recipeInput.ingredients.map((ingredient) => [
            ingredient.name.toLowerCase(), ingredient.name
        ])).entries()];
        const existingIngredients = await client.query(
            `SELECT DISTINCT ON (LOWER(name)) LOWER(name) AS normalized_name, ing_id
             FROM raw_ingredients_names
             WHERE LOWER(name) = ANY($1::text[])
             ORDER BY LOWER(name), ing_id ASC`,
            [ingredientNames.map(([normalizedName]) => normalizedName)]
        );
        const ingredientIdsByName = new Map(
            existingIngredients.rows.map((row) => [row.normalized_name, row.ing_id])
        );
        const newIngredients = ingredientNames.filter(([normalizedName]) => !ingredientIdsByName.has(normalizedName));

        const allocatedIngredients = await client.query(
            `SELECT nextval(pg_get_serial_sequence('public.ingredients', 'ing_id'))::integer AS ing_id
             FROM generate_series(1, $1::integer) AS generated(position)
             ORDER BY generated.position`,
            [newIngredients.length + 1]
        );
        const allocatedIngredientIds = allocatedIngredients.rows.map((row) => row.ing_id);
        const recipeIngredientId = allocatedIngredientIds.pop();
        const newIngredientIds = allocatedIngredientIds;
        const recipeIdResult = await client.query(
            `SELECT nextval(pg_get_serial_sequence('public.recipe', 'recipe_id'))::integer AS recipe_id`
        );
        const recipeId = recipeIdResult.rows[0].recipe_id;

        await client.query(
            `INSERT INTO ingredients (ing_id)
             SELECT UNNEST($1::integer[])`,
            [[...newIngredientIds, recipeIngredientId]]
        );

        if (newIngredients.length > 0) {
            const newIngredientNames = newIngredients.map(([, name]) => name);
            await client.query(
                `INSERT INTO raw_ingredients (ing_id)
                 SELECT UNNEST($1::integer[])`,
                [newIngredientIds]
            );
            await client.query(
                `INSERT INTO raw_ingredients_names (ing_id, name)
                 SELECT ingredient_id, ingredient_name
                 FROM UNNEST($1::integer[], $2::text[]) AS new_ingredient(ingredient_id, ingredient_name)`,
                [newIngredientIds, newIngredientNames]
            );
            newIngredients.forEach(([normalizedName], index) => {
                ingredientIdsByName.set(normalizedName, newIngredientIds[index]);
            });
        }

        await client.query(
            `INSERT INTO recipe (
                 recipe_id, name, description, cook_time_min, prep_time_min, servings,
                 "yield", yield_text, cover_image, steps, ingredient_id
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
            [
                recipeId,
                recipeInput.name,
                recipeInput.description,
                recipeInput.cookTimeMin,
                recipeInput.prepTimeMin,
                recipeInput.servings,
                recipeInput.yieldAmount,
                recipeInput.yieldText,
                recipeInput.coverImage,
                recipeInput.steps,
                recipeIngredientId
            ]
        );

        const componentIngredients = recipeInput.ingredients.map((ingredient, index) => ({
            displayOrder: index + 1,
            ingredientId: ingredientIdsByName.get(ingredient.name.toLowerCase()),
            unitName: ingredient.unitName,
            quantity: ingredient.quantity
        }));
        await client.query(
            `INSERT INTO components (recipe_id, display_order, ing_id, unitname, qnt)
             SELECT $1, component.display_order, component.ing_id, component.unitname, component.quantity
             FROM UNNEST($2::integer[], $3::integer[], $4::text[], $5::numeric[])
                 AS component(display_order, ing_id, unitname, quantity)`,
            [
                recipeId,
                componentIngredients.map((ingredient) => ingredient.displayOrder),
                componentIngredients.map((ingredient) => ingredient.ingredientId),
                componentIngredients.map((ingredient) => ingredient.unitName),
                componentIngredients.map((ingredient) => ingredient.quantity)
            ]
        );

        await client.query("COMMIT");
        transactionStarted = false;
        res.status(201).json({
            recipe_id: recipeId,
            name: recipeInput.name,
            new_ingredients_added: newIngredients.length
        });
    } catch (error) {
        if (transactionStarted) {
            await client.query("ROLLBACK").catch(() => {});
        }
        if (error.statusCode === 400) {
            return res.status(400).json({ error: error.message });
        }
        console.error(error);
        res.status(500).json({ error: "Unable to save the recipe." });
    } finally {
        client.release();
    }
});

app.get("/api/inPantry", async (req, res) => {
    try {
        const pantryName = typeof req.query.pantryName === 'string' ? req.query.pantryName.trim() || null : null;
        const result = await pool.query(
            `SELECT pantry_has.pantry_name, pantry_has.ing_id, MIN(raw_ingredients_names.name) AS name
             FROM raw_ingredients_names
             JOIN pantry_has ON raw_ingredients_names.ing_id = pantry_has.ing_id
             WHERE $1::text IS NULL OR pantry_has.pantry_name = $1
             GROUP BY pantry_has.pantry_name, pantry_has.ing_id
             ORDER BY name ASC`,
            [pantryName]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});

app.post("/api/inPantry", async (req, res) => {
    try {
        const pantryName = typeof req.body.pantry_name === 'string' ? req.body.pantry_name.trim() : '';
        const ingredientId = req.body.ing_id;
        if (!pantryName || pantryName.length > 100 || !Number.isSafeInteger(ingredientId) || ingredientId <= 0) {
            return res.status(400).json({ error: "A pantry name and one valid ingredient ID are required." });
        }

        const result = await pool.query(
            `WITH ingredient AS (
                 SELECT ing_id, MIN(name) AS name
                 FROM raw_ingredients_names
                 WHERE ing_id = $2
                 GROUP BY ing_id
             ), inserted AS (
                 INSERT INTO pantry_has (pantry_name, ing_id)
                 SELECT $1, ingredient.ing_id
                 FROM ingredient
                 WHERE NOT EXISTS (
                     SELECT 1
                     FROM pantry_has
                     WHERE pantry_name = $1 AND ing_id = ingredient.ing_id
                 )
                 ON CONFLICT DO NOTHING
                 RETURNING pantry_name, ing_id
             )
             SELECT ingredient.ing_id, ingredient.name,
                    inserted.ing_id IS NOT NULL AS added
             FROM ingredient
             LEFT JOIN inserted ON inserted.ing_id = ingredient.ing_id`,
            [pantryName, ingredientId]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Ingredient not found." });
        }

        res.status(200).json({
            ...result.rows[0],
            pantry_name: pantryName,
            already_exists: !result.rows[0].added
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});

app.get("/api/recipeInPantry/:name", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT recipe_id 
             FROM components 
             GROUP BY recipe_id 
             HAVING COUNT(*) = COUNT(*) FILTER ( 
                 WHERE ing_id IN (SELECT ing_id FROM pantry_has WHERE pantry_name = $1) 
                 )`,
            [req.params.name]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});

app.get("/api/recipesFromPantry", async (req, res) => {
    try {
        const idsText = typeof req.query.ids === 'string' ? req.query.ids.trim() : '';
        if (!idsText) {
            return res.json([]);
        }

        const ingredientIds = idsText.split(',').map(Number);
        if (ingredientIds.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
            return res.status(400).json({ error: "Valid ingredient IDs are required." });
        }

        const result = await pool.query(
            `SELECT r.recipe_id, r.name
             FROM recipe r
             WHERE EXISTS (
                 SELECT 1
                 FROM components c
                 WHERE c.recipe_id = r.recipe_id
             )
             AND NOT EXISTS (
                 SELECT 1
                 FROM components c
                 WHERE c.recipe_id = r.recipe_id
                   AND NOT (c.ing_id = ANY($1::int[]))
             )
             ORDER BY r.name ASC`,
            [[...new Set(ingredientIds)]]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});

app.get("/api/recipeInPantryPercentage", async (req, res) => {
    try {
        const idsText = typeof req.query.ids === 'string' ? req.query.ids.trim() : '';
        if (!idsText) {
            return res.json([]);
        }

        const ingredientIds = idsText.split(',').map(Number);
        if (ingredientIds.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
            return res.status(400).json({ error: "Valid ingredient IDs are required." });
        }

        const result = await pool.query(
            `WITH ingredient_slots AS (
                 SELECT component.recipe_id,
                        component.display_order,
                        BOOL_OR(component.ing_id = ANY($1::int[])) AS available
                 FROM components component
                 GROUP BY component.recipe_id, component.display_order
             ),
             recipe_coverage AS (
                 SELECT recipe_id,
                        COUNT(*) FILTER (WHERE available) AS available_count,
                        COUNT(*) AS ingredient_count
                 FROM ingredient_slots
                 GROUP BY recipe_id
             )
             SELECT recipe.recipe_id,
                    recipe.name,
                    ROUND(coverage.available_count * 100.0 / coverage.ingredient_count, 2)::double precision AS percentage_available
             FROM recipe_coverage coverage
             JOIN recipe ON recipe.recipe_id = coverage.recipe_id
             WHERE coverage.available_count * 100.0 / coverage.ingredient_count >= 50
             ORDER BY percentage_available DESC, recipe.name ASC`,
            [[...new Set(ingredientIds)]]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});
// ---------------------------------------------------------------------





app.get("/api/recursiveRecipeComponentsByID/:id", async (req, res) => {
    try {
        const result = await pool.query(
            `WITH RECURSIVE dependency_tree AS ( 
                     SELECT 
                         d.qnt, 
                         d.unitname, 
                         d.Item, 
                         d.Needs 
              
                     FROM (SELECT Recipe.ingredient_ID as Item, Components.Ing_ID as Needs, components.unitname, components.qnt 
                     From recipe NATURAL JOIN components) d 
                     WHERE Item = (Select recipe.ingredient_id FROM recipe WHERE recipe_id = $1) 
              
                     UNION ALL 
              
                     SELECT 
                         p.qnt, 
                         p.unitname, 
                         p.Item, 
                         p.Needs 
              
                     FROM dependency_tree current 
                     JOIN (SELECT Recipe.ingredient_ID as Item, Components.Ing_ID as Needs, components.unitname, components.qnt 
                                    From recipe NATURAL JOIN components) p 
                     On p.Item = current.Needs 
                 ) 
                 SELECT g.qnt, g.unitname, R.ing_id From 
                 (SELECT d.* FROM dependency_tree d 
                 WHERE NOT EXISTS ( 
                     SELECT 1 
                     FROM ( 
                         SELECT Recipe.ingredient_ID AS Item,Components.Ing_ID AS Needs 
                         FROM recipe 
                         NATURAL JOIN components 
                     ) p 
                     WHERE p.Item = d.Needs 
                 )) AS g join 
                     (SELECT Ing_ID, Name FROM ( 
                      SELECT *, 
                             ROW_NUMBER() OVER ( 
                                 PARTITION BY Ing_ID 
                                 ORDER BY Name 
                                 ) AS rn 
                      FROM RAW_Ingredients_names 
                  ) AS ranked 
             WHERE rn = 1) R on r.ing_id=g.Needs;`,
            [req.params.id]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).send("Server Error");
    }
});


const startServer = async () => {
    try {
        await pool.query('SELECT 1');
        app.listen(PORT, '0.0.0.0', () => {
            console.log(`Server is running on port ${PORT}`);
        });
    } catch (error) {
        console.error('Failed to connect to Supabase Postgres:', error.message);
        await pool.end();
        process.exitCode = 1;
    }
};

startServer();

