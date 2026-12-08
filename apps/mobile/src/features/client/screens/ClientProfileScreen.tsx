import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Avatar, Button, Card, ListRow, Toggle } from '@noexcuse/ui';
import { blockingError } from '../../../shared/api/api-error';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useMe } from '../../account/hooks/useMe';
import { useUpdatePreferences } from '../../account/hooks/usePreferences';
import { ProfileScreen } from '../../account/screens/ProfileScreen';
import { TrainingTimeSheet } from '../../survey/components/TrainingTimeSheet';
import { useSurvey } from '../../survey/hooks/useSurvey';
import { editableSurvey } from '../../survey/lib/survey-draft';
import { ReminderToggle } from '../../reminders/components/ReminderToggle';
import { UnlinkCoachSheet } from '../components/UnlinkCoachSheet';
import { useMyLinks } from '../hooks/useClientActions';

// Prototype c-profile: the badge says whether a coach is linked; the coach card (or the code entry) sits under the person.
export function ClientProfileScreen() {
  const router = useRouter();
  const links = useMyLinks();
  const [unlinking, setUnlinking] = useState(false);
  const me = useMe(true);
  const preferences = useUpdatePreferences();
  const surveyData = useSurvey(true).data;
  const survey = surveyData === undefined || surveyData === null ? null : editableSurvey(surveyData);
  const [editingTime, setEditingTime] = useState(false);
  const coachLink = links.data?.pages.flatMap((page) => page.items).find((link) => link.status !== 'ended');

  return (
    <ProfileScreen role="client" badge={t(coachLink === undefined ? 'profile.roleSolo' : 'profile.roleCoached')}>
      <Card>
        {blockingError(links) !== null ? <ApiErrorBanner error={links.error} onRetry={() => void links.refetch()} /> : null}
        {links.isPending || blockingError(links) !== null ? null : coachLink === undefined ? (
          <ListRow title={t('profile.enterCode')} onPress={() => router.navigate('/redeem')} />
        ) : (
          <>
            <ListRow
              title={coachLink.coachDisplayName ?? t('client.deletedCoach')}
              leading={<Avatar name={coachLink.coachDisplayName ?? ''} />}
            />
            <Button label={t('profile.unlinkRow')} variant="danger" onPress={() => setUnlinking(true)} />
            <UnlinkCoachSheet visible={unlinking} link={coachLink} onClose={() => setUnlinking(false)} />
          </>
        )}
      </Card>
      {survey === null ? null : (
        <Card>
          <ListRow title={t('survey.timeRow')} subtitle={survey.trainingTime} onPress={() => setEditingTime(true)} />
          {editingTime ? <TrainingTimeSheet survey={survey} onClose={() => setEditingTime(false)} /> : null}
          <ReminderToggle />
        </Card>
      )}
      <Card>
        {preferences.isError ? <ApiErrorBanner error={preferences.error} /> : null}
        {/* The switch shows the stored value: a failed change leaves the cached user as the server has it. */}
        <ListRow
          title={t('streak.toggle')}
          subtitle={t('streak.toggleHint')}
          trailing={
            <Toggle
              label={t('streak.toggle')}
              value={me.data?.showStreak !== false}
              disabled={me.data === undefined || preferences.isPending}
              onChange={(showStreak) => preferences.mutate({ showStreak })}
            />
          }
        />
      </Card>
    </ProfileScreen>
  );
}
