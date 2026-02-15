import rulesData from '../rules/rules.json';
import { NormalizedNutrients } from './normalization';

export interface ClaimResult {
    claim_id: string;
    display_name: string;
    status: 'eligible' | 'ineligible' | 'insufficient-data' | 'eligible-with-disclosure' | 'invalid';
    basis_used?: string;
    your_value?: number;
    threshold?: number | [number, number];
    comparator?: string;
    threshold_type?: 'absolute' | 'percent_dv';
    unit?: string;
    explanation: string;
    disclosure?: string | null;
    missing_inputs?: string[];
}

export interface RuleCondition {
    nutrient: string;
    basis: 'per_serving' | 'per_racc' | 'per_100g';
    comparator: '<' | '<=' | '>' | '>=' | 'between';
    threshold: number | [number, number];
    threshold_type?: 'absolute' | 'percent_dv';
    unit?: string;
}

export interface Rule {
    claim_id: string;
    display_name: string;
    nutrient_keys: string[];
    conditions: RuleCondition[];
    explanation: string;
    disclosure?: string | null;
    invalid_claim_flag?: boolean;
}

const DV_TABLE = rulesData.dv_table as Record<string, number>;
const RULES = rulesData.rules as Rule[];

export function evaluateClaims(normalized: NormalizedNutrients): ClaimResult[] {
    return RULES.map((rule) => {
        if (rule.invalid_claim_flag) {
            return {
                claim_id: rule.claim_id,
                display_name: rule.display_name,
                status: 'invalid',
                explanation: rule.explanation,
            };
        }

        // Check for missing inputs
        const missing = rule.nutrient_keys.filter(
            (key) => normalized.per_serving[key] === undefined
        );
        if (missing.length > 0) {
            return {
                claim_id: rule.claim_id,
                display_name: rule.display_name,
                status: 'insufficient-data',
                explanation: `Missing data for: ${missing.join(', ')}`,
                missing_inputs: missing,
            };
        }

        let allConditionsMet = true;
        let lastValue: number | undefined;
        let lastThreshold: number | [number, number] | undefined;
        let lastBasis: string | undefined;
        let lastComparator: string | undefined;
        let lastThresholdType: 'absolute' | 'percent_dv' | undefined;
        let lastUnit: string | undefined;

        for (const condition of rule.conditions) {
            const nutrientValue = normalized[condition.basis][condition.nutrient];
            const threshold = condition.threshold;

            let compareValue = nutrientValue;
            let targetThreshold = threshold;

            if (condition.threshold_type === 'percent_dv') {
                const dvValue = DV_TABLE[condition.nutrient];
                if (!dvValue) {
                    allConditionsMet = false;
                    break;
                }
                // compute %DV: (nutrientValue / dvValue) * 100
                compareValue = (nutrientValue / dvValue) * 100;
            }

            const met = checkCondition(compareValue, condition.comparator, targetThreshold);
            if (!met) {
                allConditionsMet = false;
                // Even if not met, we want to know what it was for display purposes if it's the first failure or just the last one
            }

            lastValue = compareValue;
            lastThreshold = targetThreshold;
            lastBasis = condition.basis;
            lastComparator = condition.comparator;
            lastThresholdType = condition.threshold_type || 'absolute';
            lastUnit = condition.unit;
        }

        return {
            claim_id: rule.claim_id,
            display_name: rule.display_name,
            status: allConditionsMet ? 'eligible' : 'ineligible',
            basis_used: lastBasis,
            your_value: lastValue,
            threshold: lastThreshold,
            comparator: lastComparator,
            threshold_type: lastThresholdType,
            unit: lastUnit,
            explanation: rule.explanation,
            disclosure: rule.disclosure,
        };
    });
}

function checkCondition(
    value: number,
    comparator: string,
    threshold: number | [number, number]
): boolean {
    switch (comparator) {
        case '<':
            return value < (threshold as number);
        case '<=':
            return value <= (threshold as number);
        case '>':
            return value > (threshold as number);
        case '>=':
            return value >= (threshold as number);
        case 'between':
            const [min, max] = threshold as [number, number];
            return value >= min && value <= max;
        default:
            return false;
    }
}
