import { ListRow } from '@noexcuse/ui';
import type { ProgramTemplate } from '@noexcuse/domain';
import { templateMinutes } from '@noexcuse/domain';
import { t } from '../../../shared/i18n';
import { LEVEL_LABEL } from '../lib/own-week';

interface TemplateRowProps {
  readonly template: ProgramTemplate;
  // The client's training days in a week: a template with as many days is marked as fitting.
  readonly trainingDayCount: number;
  readonly divided: boolean;
  readonly onPress: () => void;
}

export function TemplateRow({ template, trainingDayCount, divided, onPress }: TemplateRowProps) {
  const meta = t('ownWeek.templateMeta', {
    perWeek: String(template.daysPerWeek),
    minutes: String(templateMinutes(template)),
    level: t(LEVEL_LABEL[template.level]),
  });
  const fits = template.daysPerWeek === trainingDayCount ? ` · ${t('ownWeek.fitsDays', { count: String(trainingDayCount) })}` : '';
  return (
    <ListRow
      title={template.name}
      subtitle={`${meta}${fits}`}
      divided={divided}
      onPress={onPress}
    />
  );
}
