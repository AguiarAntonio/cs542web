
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
    onSearchTextChange: (value: string) => void;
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

const capitalizeFirstLetter = (value: string): string =>
    value.charAt(0).toUpperCase() + value.slice(1);

function SearchBar({
                       searchText,
                       onSearchTextChange,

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

    return (
        <div className="search-bar">

            {/* Search text */}
            <div className="search-text">
                <label className="search-text-label" htmlFor="recipe-search">Search recipes</label>
                <TextField
                    id="recipe-search"
                    aria-label="Search recipes"
                    placeholder="Search recipes..."
                    variant="outlined"
                    size="small"
                    fullWidth
                    value={searchText}
                    onChange={(event) => {
                        onSearchTextChange(event.target.value);
                    }}
                />
            </div>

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
                    title={capitalizeFirstLetter(restriction.name)}
                    placeholder={`Search ${capitalizeFirstLetter(restriction.name)}...`}
                />
            ))}

        </div>
    );
}

export default SearchBar;
