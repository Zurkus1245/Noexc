import { Screen, ScreenHeader } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';
import { MyTodayGate } from '../../account/components/MyTodayGate';
import { FoodPicker } from '../components/FoodPicker';
import { OwnFoodForm } from '../components/OwnFoodForm';

// Adding to today's food log: find a food and its grams, or describe one's own food first.
export function FoodAddScreen() {
  return (
    <MyTodayGate>
      {(today) => (
        <Screen scroll>
          <ScreenHeader title={t('food.addTitle')} />
          <FoodPicker date={today} />
          <OwnFoodForm />
        </Screen>
      )}
    </MyTodayGate>
  );
}
