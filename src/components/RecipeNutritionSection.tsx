import {nutritionFields, type RecipeNutrition} from '../utils/recipeNutrition'

type Props = {
    nutrition: RecipeNutrition[]
    loading: boolean
    error: string
}

const formatNutritionValue = (value: number | string) => {
    const text = String(value).trim()
    if (!text.includes('.')) {
        return text
    }

    return text.replace(/0+$/, '').replace(/\.$/, '')
}

function RecipeNutritionSection({nutrition, loading, error}: Props) {
    const populatedRecords = nutrition.map((record) => ({
        record,
        values: nutritionFields.flatMap(({field, label}) => {
            const value = record[field]
            return value == null || value === '' ? [] : [{label, value: formatNutritionValue(value)}]
        })
    })).filter(({values}) => values.length > 0)

    return (
        <div className="detail-section recipe-information-section nutrition-section">
            <h3><span aria-hidden="true">✦</span> Nutrition</h3>
            {loading ? (
                <p className="state-message" role="status">Loading nutrition information…</p>
            ) : error ? (
                <p className="state-message error-message" role="alert">{error}</p>
            ) : populatedRecords.length > 0 ? (
                <div className="nutrition-records">
                    {populatedRecords.map(({record, values}, index) => (
                        <div className="nutrition-record" key={index}>
                            {populatedRecords.length > 1 && <p className="eyebrow">Nutrition details {index + 1}</p>}
                            <dl className="recipe-information-list">
                                {values.map(({label, value}) => (
                                    <div key={label}>
                                        <dt>{label}</dt>
                                        <dd>{value}</dd>
                                    </div>
                                ))}
                            </dl>
                            {record.estimated && <p className="nutrition-estimate-note">Nutrition values are estimated.</p>}
                        </div>
                    ))}
                </div>
            ) : (
                <p className="state-message">No nutrition information available.</p>
            )}
        </div>
    )
}

export default RecipeNutritionSection