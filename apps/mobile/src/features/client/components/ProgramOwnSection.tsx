import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { Card, Icon, ListRow, Text, colors, spacing } from '@noexcuse/ui';
import type { LocalDate } from '@noexcuse/contracts';
import { t } from '../../../shared/i18n';
import { builderPath, dayAccusative } from '../lib/own-week';
import { TemplateList } from './TemplateList';

const ICON_SIZE = 22;

interface ProgramOwnSectionProps {
  // The day the builder opens for; null when the shown week has no day to build for.
  readonly buildDate: LocalDate | null;
  readonly trainingDayCount: number;
  readonly onSelectTemplate: (templateId: string) => void;
}

// The solo part of the Program tab: build a workout for the focused day, or pick a template.
export function ProgramOwnSection({ buildDate, trainingDayCount, onSelectTemplate }: ProgramOwnSectionProps) {
  const router = useRouter();
  return (
    <>
      {buildDate === null ? null : (
        <Card>
          <ListRow
            title={t('ownWeek.buildOwn')}
            subtitle={t('ownWeek.buildOwnHint', { day: dayAccusative(buildDate) })}
            leading={<Icon name="plus" size={ICON_SIZE} color={colors.accent} />}
            onPress={() => router.navigate(builderPath(buildDate))}
          />
        </Card>
      )}
      <Text variant="heading">{t('ownWeek.templates')}</Text>
      <TemplateList trainingDayCount={trainingDayCount} onSelect={onSelectTemplate} />
      <Text variant="caption" tone="muted" style={styles.source}>
        {t('ownWeek.templatesSource')}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  source: { paddingHorizontal: spacing.xs },
});
