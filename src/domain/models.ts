export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export const BASES = ['grams', 'unit', 'portion'] as const;
export const STATES = ['unspecified', 'raw', 'frozen', 'cooked'] as const;
export const FOOD_KINDS = ['custom', 'commercial', 'restaurant', 'recipe', 'combination'] as const;
export const ACTIVITIES = ['sedentary', 'light', 'moderate', 'high', 'veryHigh'] as const;
export const AIM = ['loss', 'muscle', 'maintenance', 'recomposition'] as const;
export const TIME_SLOTS = ['morning', 'afternoon', 'night'] as const;

export type Meal = typeof MEALS[number];
export type Basis = typeof BASES[number];
export type FoodState = typeof STATES[number];
export type FoodKind = typeof FOOD_KINDS[number];
export type TimeSlot = typeof TIME_SLOTS[number];

export const REQUIRED_NUTRIENTS = ['kcal', 'protein'] as const;
export const OPTIONAL_NUTRIENTS = ['carbs', 'fat', 'sugar', 'fiber', 'sodium'] as const;
export const NUTRIENT_KEYS = [...REQUIRED_NUTRIENTS, ...OPTIONAL_NUTRIENTS] as const;
export type Nutrient = typeof NUTRIENT_KEYS[number];
type Extra = typeof OPTIONAL_NUTRIENTS[number];
export type Nutrition = Record<Exclude<Nutrient, Extra>, number> & Record<Extra, number | null>;
export type Targets = Record<Exclude<Nutrient, 'sodium'> | 'water', number>;

export interface Profile {
  name: string;
  age: number;
  sex: 'female' | 'male' | 'unspecified';
  height: number;
  initialWeight: number;
  targetWeight: number;
  activity: typeof ACTIVITIES[number];
  sessions: number;
  aim: typeof AIM[number];
}

export interface Settings {
  theme: 'system' | 'dark' | 'light';
  cutoff: 'midnight' | 'custom' | 'manual';
  cutoffTime: string;
  manualDay: string | null;
}

export interface FoodDefinition {
  barcode?: string;
  name: string;
  brand: string;
  kind: FoodKind;
  basis: Basis;
  state: FoodState;
  gramsPerServing: number | null;
  nutrition: Nutrition;
  source: 'label' | 'estimate' | 'manual' | 'calculated';
  sourceNote: string;
}

export interface RecipeItem {
  foodId: string;
  name: string;
  quantity: number;
  basis: Basis;
  nutrition: Nutrition;
}

export interface Food extends FoodDefinition {
  id: string;
  favorite: boolean;
  lastUsed: string | null;
  items: RecipeItem[];
}

export interface Entry extends FoodDefinition {
  id: string;
  foodId: string | null;
  date: string;
  meal: Meal;
  quantity: number;
  consumedGrams: number | null;
  total: Nutrition;
}

export interface WeightEntry {
  id: string;
  date: string;
  time: string;
  slot: TimeSlot;
  kg: number;
  fat: number | null;
  waist: number | null;
}

export const INITIAL_SETTINGS: Settings = {
  theme: 'system', cutoff: 'midnight', cutoffTime: '04:00', manualDay: null,
};
