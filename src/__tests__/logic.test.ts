import { normalizeNutrients } from '../lib/normalization';
import { evaluateClaims } from '../lib/evaluator';

describe('FDA Claim Checker Refined Logic', () => {
    describe('Normalization', () => {
        it('correctly scales values based on serving size', () => {
            const inputs = { sodium: 240 }; // 240mg per 100g
            const context = { serving_size_g: 50 };
            const normalized = normalizeNutrients(inputs, 'per_100g', context);

            expect(normalized.per_serving.sodium).toBe(120);
            expect(normalized.per_racc.sodium).toBe(120);
        });
    });

    describe('Claim Evaluation (Refined)', () => {
        it('validates "Low Fat" claim (eligible)', () => {
            const normalized = {
                per_100g: { fat: 2 },
                per_serving: { fat: 1 },
                per_racc: { fat: 1 } // <= 3g per RACC
            };
            const results = evaluateClaims(normalized);
            const lowFat = results.find(r => r.claim_id === 'low_fat');
            expect(lowFat?.status).toBe('eligible');
        });

        it('validates "High Fiber" claim based on 25g DV (PDF accuracy)', () => {
            // Fiber DV is 25g in updated rules.json
            // 20% of 25g = 5g
            const normalized = {
                per_100g: { fiber: 12 },
                per_serving: { fiber: 6 },
                per_racc: { fiber: 6 } // 6g >= 5g (20%)
            };
            const results = evaluateClaims(normalized);
            const highFiber = results.find(r => r.claim_id === 'high_fiber');
            expect(highFiber?.status).toBe('eligible');
        });

        it('validates "Low Calorie" claim', () => {
            // <= 40 cal per RACC
            const normalized = {
                per_100g: { calories: 60 },
                per_serving: { calories: 30 },
                per_racc: { calories: 30 }
            };
            const results = evaluateClaims(normalized);
            const lowCal = results.find(r => r.claim_id === 'low_calorie');
            expect(lowCal?.status).toBe('eligible');
        });

        it('still blocks "Low Sugar"', () => {
            const normalized = {
                per100g: { sugar: 1 },
                per_serving: { sugar: 1 },
                per_racc: { sugar: 1 }
            } as any;
            const results = evaluateClaims(normalized);
            const lowSugar = results.find(r => r.claim_id === 'low_sugar_invalid');
            expect(lowSugar?.status).toBe('invalid');
        });
    });
});
