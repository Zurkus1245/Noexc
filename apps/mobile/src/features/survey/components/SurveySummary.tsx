import { Text } from '@noexcuse/ui';
import type { Goal } from '@noexcuse/contracts';
import { ageOn, todayInTimeZone } from '@noexcuse/domain';
import { formatNumber } from '../../../shared/format/number';
import { t, type MessageKey } from '../../../shared/i18n';
import { useMe } from '../../account/hooks/useMe';
import { useBodyEntries } from '../../client/hooks/useHealthRecords';
import { useSurvey } from '../hooks/useSurvey';

const GOAL_LABEL_KEY: Record<Goal, MessageKey> = {
  cut: 'survey.goal.cut',
  bulk: 'survey.goal.bulk',
  strength: 'survey.goal.strength',
  keep: 'survey.goal.keep',
};
const MISSING = '—';
const WEIGHT_DIGITS = 1;

// Profile line of a client (mockup «{age} · {h} см · {w} кг · {goal}»); shown once the survey exists.
export function SurveySummary() {
  const me = useMe(true).data;
  const survey = useSurvey(true).data;
  const body = useBodyEntries();
  if (me === undefined || survey === undefined || survey === null) return null;

  const weightKg = body.data?.pages.flatMap((page) => page.items).find((entry) => entry.weightKg !== null)?.weightKg ?? null;
  const age = ageOn(survey.birthDate, todayInTimeZone(me.timezone, new Date()));
  const goal = survey.goal === 'unknown' ? MISSING : t(GOAL_LABEL_KEY[survey.goal]);
  return (
    <Text tone="muted">
      {t('survey.profileLine', {
        age: String(age),
        height: String(survey.heightCm),
        weight: weightKg === null ? MISSING : formatNumber(weightKg, WEIGHT_DIGITS),
        goal,
      })}
    </Text>
  );
}
