export const getRecipeSteps = (steps: unknown): string[] => {
    const entries = Array.isArray(steps)
        ? steps
        : typeof steps === 'string'
            ? steps.split(/\r?\n/)
            : []

    return entries
        .filter((step): step is string => typeof step === 'string')
        .map((step) => step.trim())
        .filter((step) => step.length > 0 && !/^step\s*#?\s*\d+\s*[:.)-]?$/i.test(step))
}