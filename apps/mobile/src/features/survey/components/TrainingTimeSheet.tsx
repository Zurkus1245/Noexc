import type { PutSurveyRequest } from '@noexcuse/contracts';
import { Button, Sheet } from '@noexcuse/ui';
import { useState } from 'react';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useUpdateTrainingTime } from '../hooks/useSurvey';
import { TrainingTimeSteppers } from './TrainingTimeSteppers';

interface TrainingTimeSheetProps {
  readonly survey: PutSurveyRequest;
  readonly onClose: () => void;
}

// Profile: changes only the training time; the rest of the survey is sent back as stored. Saved means a server 2xx.
export function TrainingTimeSheet({ survey, onClose }: TrainingTimeSheetProps) {
  const [time, setTime] = useState(survey.trainingTime);
  const save = useUpdateTrainingTime();
  return (
    <Sheet visible title={t('survey.timeSheetTitle')} onClose={onClose}>
      <TrainingTimeSteppers value={time} onChange={setTime} />
      {save.isError ? <ApiErrorBanner error={save.error} onRetry={() => save.mutate({ survey, trainingTime: time })} /> : null}
      <Button
        label={t('survey.timeSave')}
        loading={save.isPending}
        onPress={() => save.mutate({ survey, trainingTime: time }, { onSuccess: onClose })}
      />
    </Sheet>
  );
}
