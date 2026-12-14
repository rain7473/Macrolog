import type { Meal } from '@/domain/models';
import type { FoodValues } from './food-fields';

export type Draft = {
  values: FoodValues;
  quantity: string;
  meal?: Meal;
  foodId?: string;
  toCatalog?: boolean;
  photo?: string;
  notice: string;
};
