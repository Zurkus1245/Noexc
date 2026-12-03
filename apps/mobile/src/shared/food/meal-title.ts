import type { MealKey } from '@noexcuse/domain';
import { type MessageKey, t } from '../i18n';

const MEAL_MESSAGE_KEYS: Record<MealKey, MessageKey> = {
  breakfast: 'meals.breakfast',
  lunch: 'meals.lunch',
  snack: 'meals.snack',
  dinner: 'meals.dinner',
  none: 'meals.none',
};

export const mealTitle = (meal: MealKey): string => t(MEAL_MESSAGE_KEYS[meal]);
