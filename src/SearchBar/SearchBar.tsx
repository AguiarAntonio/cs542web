
import TextField from '@mui/material/TextField';
import type { Dispatch, SetStateAction } from 'react';

import GenericAutocomplete from './GenericAutocomplete/GenericAutocomplete';
import './SearchBar.css';

// Data types
type Tag = {
    name: string;
};

type Ingredient = {
    ing_id: number;
    name: string;
};

type Restriction = {
    name: string;
    options: string[];
};

type SearchBarProps = {
    ingredients: Ingredient[];
    selectedIngredients: number[];
    setSelectedIngredients: Dispatch<SetStateAction<number[]>>;

    tags: Tag[];
    selectedTags: string[];
    setSelectedTags: Dispatch<SetStateAction<string[]>>;

    restrictions: Restriction[];
    selectedRestrictions: Record<string, string[]>;
    setSelectedRestrictions: Dispatch<
        SetStateAction<Record<string, string[]>>
    >;

    searchText: string;
    setSearchText: Dispatch<SetStateAction<string>>;
};

// Ingredient functions
const getIngredientId = (ingredient: Ingredient): number =>
    ingredient.ing_id;

const getIngredientName = (ingredient: Ingredient): string =>
    ingredient.name;

// Tag functions
const getTagId = (tag: Tag): string =>
    tag.name;

const getTagName = (tag: Tag): string =>
    tag.name;

// String functions for restriction options
const getStringId = (option: string): string =>
    option;

const getStringName = (option: string): string =>
    option;

function SearchBar({
                       searchText,
                       setSearchText,

                       ingredients,
                       selectedIngredients,
                       setSelectedIngredients,

                       tags,
                       selectedTags,
                       setSelectedTags,

                       restrictions,
                       selectedRestrictions,
                       setSelectedRestrictions,
                   }: SearchBarProps) {

    // @ts-ignore
    // @ts-ignore
    return (
        <div className="search-bar">

            {/* Search text */}
            <TextField
                className="search-text"
                id="recipe-search"
                label="Search recipes"
                variant="filled"
                value={searchText}
                onChange={(event) => {
                    setSearchText(event.target.value);
                }}
            />

            {/* Ingredients */}
            <GenericAutocomplete
                id="ingredient-autocomplete"
                items={ingredients}
                selectedIds={selectedIngredients}
                setSelectedIds={setSelectedIngredients}
                getId={getIngredientId}
                getName={getIngredientName}
                title="Select ingredients"
                placeholder="Search ingredients..."
            />

            {/* Tags */}
            <GenericAutocomplete
                id="tag-autocomplete"
                items={tags}
                selectedIds={selectedTags}
                setSelectedIds={setSelectedTags}
                getId={getTagId}
                getName={getTagName}
                title="Select tags"
                placeholder="Search tags..."
            />

            {/* Restrictions */}
            {restrictions.map((restriction, index) => (
                <GenericAutocomplete
                    key={restriction.name}
                    id={`restriction-autocomplete-${index}`}
                    mode="multiple"
                    items={restriction.options}
                    selectedIds={
                        selectedRestrictions[restriction.name] ?? []
                    }
                    setSelectedIds={(nextSelectedIds) => {
                        setSelectedRestrictions(previous => {
                            const currentSelection =
                                previous[restriction.name] ?? [];

                            const updatedSelection =
                                typeof nextSelectedIds === 'function'
                                    ? nextSelectedIds(currentSelection)
                                    : nextSelectedIds;

                            const updated = { ...previous };

                            if (updatedSelection.length === 0) {
                                delete updated[restriction.name];
                            } else {
                                updated[restriction.name] = updatedSelection;
                            }

                            return updated;
                        });
                    }}
                    getId={getStringId}
                    getName={getStringName}
                    title={restriction.name}
                    placeholder={`Search ${restriction.name}...`}
                />
            ))}

        </div>
    );
}

export default SearchBar;
