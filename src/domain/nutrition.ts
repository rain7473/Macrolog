import { NUTRIENT_KEYS, OPTIONAL_NUTRIENTS, REQUIRED_NUTRIENTS, type FoodDefinition, type Nutrition, type Profile, type Targets } from './models';

export const EMPTY_NUTRITION: Nutrition = {
  kcal: 0, protein: 0, carbs: 0, fat: 0, sugar: 0, fiber: 0, sodium: 0,
};

export function round(value: number, places = 2): number {
  const dec = 10 ** places;
  return Math.round((value + Number.EPSILON) * dec) / dec;
}

export function scale(nutrition: Nutrition, factor: number): Nutrition {
  const result = { ...nutrition };
  for (const key of NUTRIENT_KEYS) {
    const value = nutrition[key];
    if (value !== null) result[key] = round(value * factor, 4);
  }
  return result;
}

export function sum(items: Nutrition[]): Nutrition {
  const result = { ...EMPTY_NUTRITION };
  for (const item of items) {
    for (const key of REQUIRED_NUTRIENTS) result[key] += item[key];
    for (const key of OPTIONAL_NUTRIENTS) {
      const previous = result[key], value = item[key];
      result[key] = previous === null || value === null ? null : previous + value;
    }
  }
  return scale(result, 1);
}

// Each optional metric uses only the days that have complete data for that metric.
export function dailyAverage(rows: Nutrition[]): Nutrition | null {
  if (!rows.length) return null;
  const avg = scale(sum(rows), 1 / rows.length);
  for (const key of OPTIONAL_NUTRIENTS) {
    const known = rows.flatMap(row => row[key] === null ? [] : [row[key]]);
    avg[key] = known.length ? round(known.reduce((a,b) => a + b, 0) / known.length, 4) : null;
  }
  return avg;
}

export function portion(food: Pick<FoodDefinition, 'basis' | 'gramsPerServing' | 'nutrition'>, quantity: number) {
  const gramsPerServing = food.gramsPerServing;
  return {
    total: scale(food.nutrition, food.basis === 'grams' ? quantity / 100 : quantity),
    consumedGrams: food.basis === 'grams' ? quantity : gramsPerServing === null ? null : round(gramsPerServing * quantity, 4),
  };
}

const activityFactor = { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725, veryHigh: 1.9 };
const adjustments = {
  loss: { energy: 0.85, protein: 0.30, fat: 0.28 },
  muscle: { energy: 1.10, protein: 0.25, fat: 0.28 },
  maintenance: { energy: 1, protein: 0.25, fat: 0.30 },
  recomposition: { energy: 1, protein: 0.30, fat: 0.28 },
};

export function estimateGoals(profile: Profile): { bmr: number; tdee: number; targets: Targets } | null {
  if (profile.sex === 'unspecified') return null;
  const adjustment = adjustments[profile.aim];
  const bmr = 10 * profile.initialWeight + 6.25 * profile.height - 5 * profile.age + (profile.sex === 'male' ? 5 : -161);
  const tdee = bmr * activityFactor[profile.activity];
  const kcal = Math.max(1200, Math.round(tdee * adjustment.energy));
  return {
    bmr: Math.round(bmr), tdee: Math.round(tdee),
    targets: {
      kcal,
      protein: Math.round(kcal * adjustment.protein / 4),
      carbs: Math.round(kcal * (1 - adjustment.protein - adjustment.fat) / 4),
      fat: Math.round(kcal * adjustment.fat / 9),
      sugar: 50, fiber: 28, water: 2000,
    },
  };
}

export function withinGoal(kcal: number, target: number): boolean {
  return Math.abs(kcal - target) <= target * 0.05;
}
