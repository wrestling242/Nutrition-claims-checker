export interface ProductContext {
  serving_size_g: number;
  racc_g?: number;
}

export interface NutrientInputs {
  [key: string]: number; // value in g, mg, or mcg
}

export interface NormalizedNutrients {
  per_100g: NutrientInputs;
  per_serving: NutrientInputs;
  per_racc: NutrientInputs;
}

export function normalizeNutrients(
  inputs: NutrientInputs,
  basis: 'per_100g' | 'per_serving',
  context: ProductContext
): NormalizedNutrients {
  const { serving_size_g, racc_g } = context;
  const effective_racc = racc_g || serving_size_g;

  const per_100g: NutrientInputs = {};
  const per_serving: NutrientInputs = {};
  const per_racc: NutrientInputs = {};

  for (const [key, value] of Object.entries(inputs)) {
    let base100gValue: number;

    if (basis === 'per_serving') {
      base100gValue = (value * 100) / serving_size_g;
    } else {
      base100gValue = value;
    }

    per_100g[key] = base100gValue;
    per_serving[key] = base100gValue * (serving_size_g / 100);
    per_racc[key] = base100gValue * (effective_racc / 100);
  }

  return {
    per_100g,
    per_serving,
    per_racc,
  };
}
