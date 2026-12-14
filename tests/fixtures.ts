import type { FoodDefinition, Profile, Targets } from '../src/domain/models';

// Datos ficticios usados exclusivamente por las pruebas.
export const profile: Profile = {
  name: 'Perfil de prueba', age: 30, sex: 'male', height: 175, initialWeight: 70, targetWeight: 68,
  activity: 'moderate', sessions: 3, aim: 'loss',
};

export const targets: Targets = { kcal: 2200, protein: 140, carbs: 240, fat: 73, sugar: 50, fiber: 28, water: 2000 };

export const food: FoodDefinition = {
  name: 'Alimento de prueba', brand: '', basis: 'grams', kind: 'custom', state: 'cooked',
  gramsPerServing: null, source: 'manual', sourceNote: '',
  nutrition: { kcal: 170, protein: 21, carbs: 10, fat: 5, sugar: 1.2, fiber: 2, sodium: 60 },
};
