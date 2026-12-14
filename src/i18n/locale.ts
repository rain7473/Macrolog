import type { Basis, FoodKind, FoodState, Meal, Nutrient, TimeSlot } from '../domain/models';
import { dateObject } from '../domain/dates';

export const locale = 'es-PA';
export const number = (value: number, digits = 1) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
export function formatDate(day: string, options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat(locale, options).format(dateObject(day));
}

export const mealNames: Record<Meal, string> = { breakfast: 'Desayuno', lunch: 'Almuerzo', dinner: 'Cena', snack: 'Snacks' };
export const basisNames: Record<Basis, string> = { grams: '100 g', unit: 'Unidad', portion: 'Porción' };
export const quantities: Record<Basis, string> = { grams: 'g', unit: 'unid.', portion: 'porc.' };
export const states: Record<FoodState, string> = { unspecified: 'Sin especificar', raw: 'Crudo', frozen: 'Congelado', cooked: 'Cocido' };
export const kinds: Record<FoodKind, string> = { custom: 'Personalizado', commercial: 'Comercial', restaurant: 'Restaurante', recipe: 'Receta', combination: 'Combinación' };
export const slots: Record<TimeSlot, string> = { morning: 'Mañana', afternoon: 'Tarde', night: 'Noche' };
export const nutrientNames: Record<Nutrient, string> = { kcal: 'Energía', protein: 'Proteína', carbs: 'Carbohidratos', fat: 'Grasa', sugar: 'Azúcares', fiber: 'Fibra', sodium: 'Sodio' };
export const sourceNames = { label: 'Etiqueta o ficha', manual: 'Fuente pendiente', estimate: 'Estimación sin confirmar', calculated: 'Calculado desde ingredientes' } as const;
