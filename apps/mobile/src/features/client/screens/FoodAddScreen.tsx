import { useLocalSearchParams } from 'expo-router';
import { Screen, ScreenHeader } from '@noexcuse/ui';
import { MealInputSchema } from '@noexcuse/contracts';
import { mealTitle } from '../../../shared/food/meal-title';
import { t } from '../../../shared/i18n';
import { MyTodayGate } from '../../account/components/MyTodayGate';
import { FoodPicker } from '../components/FoodPicker';
import { OwnFoodForm } from '../components/OwnFoodForm';

// Adding to today's food log: find a food and its grams, or describe one's own food first. The meal comes from the
// route and is checked with the contract; a missing or unknown meal adds the entry without one.
export function FoodAddScreen() {
  const params = useLocalSearchParams<{ meal?: string }>();
  const parsed = MealInputSchema.safeParse(params.meal);
  const meal = parsed.success ? parsed.data : undefined;
  return (
    <MyTodayGate>
      {(today) => (
        <Screen scroll>
          <ScreenHeader title={meal === undefined ? t('food.addTitle') : mealTitle(meal)} />
          <FoodPicker date={today} meal={meal} />
          <OwnFoodForm />
        </Screen>
      )}
    </MyTodayGate>
  );
}
