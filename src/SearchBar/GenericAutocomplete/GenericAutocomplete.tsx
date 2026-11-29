
import useAutocomplete from '@mui/material/useAutocomplete';
import CheckIcon from '@mui/icons-material/Check';
import { useMemo } from 'react';
import type { Dispatch, SetStateAction } from 'react';

import './GenericAutocomplete.css';

// --------------------------------------------------
// Shared properties
// --------------------------------------------------

type SharedAutocompleteProps<T, ID extends string | number> = {
    items: T[];

    getId: (item: T) => ID;
    getName: (item: T) => string;

    title: string;
    placeholder?: string;
    id?: string;
};

// --------------------------------------------------
// Multiple selection properties
// --------------------------------------------------

type MultipleAutocompleteProps<T, ID extends string | number> =
    SharedAutocompleteProps<T, ID> & {
    mode?: 'multiple';

    selectedIds: ID[];
    setSelectedIds: Dispatch<SetStateAction<ID[]>>;
};

// --------------------------------------------------
// Single selection properties
// --------------------------------------------------

type SingleAutocompleteProps<T, ID extends string | number> =
    SharedAutocompleteProps<T, ID> & {
    mode: 'single';

    selectedId: ID | null;
    onSelectedIdChange: (id: ID | null) => void;
};

// --------------------------------------------------
// Combined properties
// --------------------------------------------------

type GenericAutocompleteProps<T, ID extends string | number> =
    | MultipleAutocompleteProps<T, ID>
    | SingleAutocompleteProps<T, ID>;

// --------------------------------------------------
// Generic component
// --------------------------------------------------

function GenericAutocomplete<T, ID extends string | number>(
    props: GenericAutocompleteProps<T, ID>
) {
    if (props.mode === 'single') {
        return (
            <SingleAutocomplete<T, ID>
                {...props}
            />
        );
    }

    return (
        <MultipleAutocomplete<T, ID>
            {...props}
        />
    );
}

// ==================================================
// MULTIPLE SELECTION
// ==================================================

function MultipleAutocomplete<T, ID extends string | number>({
                                                                 items,
                                                                 selectedIds,
                                                                 setSelectedIds,
                                                                 getId,
                                                                 getName,
                                                                 title,
                                                                 placeholder = 'Search...',
                                                                 id,
                                                             }: MultipleAutocompleteProps<T, ID>) {

    // Create a Set for efficient selected-ID lookups.
    const selectedIdSet = useMemo(
        () => new Set(selectedIds),
        [selectedIds]
    );

    // Convert selected IDs into their corresponding objects.
    const selectedItems = useMemo(
        () => items.filter(item => selectedIdSet.has(getId(item))),
        [items, selectedIdSet, getId]
    );

    const {
        getRootProps,
        getInputLabelProps,
        getInputProps,
        getListboxProps,
        getOptionProps,
        groupedOptions,
        value,
        setAnchorEl,
    } = useAutocomplete<T, true>({
        id,
        multiple: true,
        options: items,

        getOptionLabel: getName,

        isOptionEqualToValue: (option, selected) =>
            getId(option) === getId(selected),

        value: selectedItems,

        onChange: (_event, newValue) => {
            setSelectedIds(newValue.map(getId));
        },
    });

    return (
        <div className="autocomplete">

            <label
                {...getInputLabelProps()}
                className="autocomplete-label"
            >
                {title}
            </label>

            <div
                {...getRootProps()}
                ref={setAnchorEl}
                className="autocomplete-input-wrapper"
            >
                <div className="autocomplete-tags">
                    {value.map(item => (
                        <span
                            className="autocomplete-tag"
                            key={getId(item)}
                        >
                            {getName(item)}
                        </span>
                    ))}
                </div>

                <input
                    {...getInputProps()}
                    className="autocomplete-input"
                    placeholder={
                        value.length === 0
                            ? placeholder
                            : ''
                    }
                />
            </div>

            {groupedOptions.length > 0 && (
                <ul
                    {...getListboxProps()}
                    className="autocomplete-listbox"
                >
                    {groupedOptions.map((item, index) => {
                        const {
                            key,
                            ...optionProps
                        } = getOptionProps({
                            option: item,
                            index,
                        });

                        const isSelected =
                            selectedIdSet.has(getId(item));

                        return (
                            <li
                                key={key}
                                {...optionProps}
                                className={
                                    isSelected
                                        ? 'autocomplete-option selected'
                                        : 'autocomplete-option'
                                }
                            >
                                <span>
                                    {getName(item)}
                                </span>

                                {isSelected && (
                                    <CheckIcon fontSize="small" />
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

        </div>
    );
}

// ==================================================
// SINGLE SELECTION
// ==================================================

function SingleAutocomplete<T, ID extends string | number>({
                                                               items,
                                                               selectedId,
                                                               onSelectedIdChange,
                                                               getId,
                                                               getName,
                                                               title,
                                                               placeholder = 'Select...',
                                                               id,
                                                           }: SingleAutocompleteProps<T, ID>) {

    // Find the selected object using its ID.
    const selectedItem = useMemo(
        () =>
            selectedId === null
                ? null
                : items.find(item => getId(item) === selectedId) ?? null,
        [items, selectedId, getId]
    );

    const {
        getRootProps,
        getInputLabelProps,
        getInputProps,
        getListboxProps,
        getOptionProps,
        groupedOptions,
        value,
        setAnchorEl,
    } = useAutocomplete<T, false>({
        id,
        multiple: false,
        options: items,

        getOptionLabel: getName,

        isOptionEqualToValue: (option, selected) =>
            getId(option) === getId(selected),

        value: selectedItem,

        // Return the selected ID to the parent.
        onChange: (_event, newValue) => {
            onSelectedIdChange(
                newValue === null ? null : getId(newValue)
            );
        },
    });

    return (
        <div className="autocomplete">

            <label
                {...getInputLabelProps()}
                className="autocomplete-label"
            >
                {title}
            </label>

            <div
                {...getRootProps()}
                ref={setAnchorEl}
                className="autocomplete-input-wrapper"
            >
                <input
                    {...getInputProps()}
                    className="autocomplete-input"
                    placeholder={placeholder}
                />
            </div>

            {groupedOptions.length > 0 && (
                <ul
                    {...getListboxProps()}
                    className="autocomplete-listbox"
                >
                    {groupedOptions.map((item, index) => {
                        const {
                            key,
                            ...optionProps
                        } = getOptionProps({
                            option: item,
                            index,
                        });

                        const isSelected =
                            value !== null &&
                            getId(value) === getId(item);

                        return (
                            <li
                                key={key}
                                {...optionProps}
                                className={
                                    isSelected
                                        ? 'autocomplete-option selected'
                                        : 'autocomplete-option'
                                }
                            >
                                <span>
                                    {getName(item)}
                                </span>

                                {isSelected && (
                                    <CheckIcon fontSize="small" />
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

        </div>
    );
}

export default GenericAutocomplete;
