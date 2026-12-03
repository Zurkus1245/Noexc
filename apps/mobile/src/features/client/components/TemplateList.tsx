import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, spacing } from '@noexcuse/ui';
import { PROGRAM_TEMPLATES, type ProgramKind } from '@noexcuse/domain';
import { t, type MessageKey } from '../../../shared/i18n';
import { KIND_LABEL } from '../lib/own-week';
import { TemplateRow } from './TemplateRow';

type Filter = 'all' | ProgramKind;

const FILTER_LABEL = { all: 'ownWeek.kind.all', ...KIND_LABEL } as const satisfies Record<Filter, MessageKey>;
const FILTERS: readonly Filter[] = ['all', 'full', 'split', 'home'];

interface TemplateListProps {
  readonly trainingDayCount: number;
  readonly onSelect: (templateId: string) => void;
}

// Templates filtered by kind (chips Все / Фулбоди / Сплит / Дома), each row opens its sheet.
export function TemplateList({ trainingDayCount, onSelect }: TemplateListProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const templates = PROGRAM_TEMPLATES.filter((template) => filter === 'all' || template.kind === filter);
  return (
    <View style={styles.block}>
      <View style={styles.chips}>
        {FILTERS.map((value) => (
          <Chip key={value} label={t(FILTER_LABEL[value])} selected={filter === value} onPress={() => setFilter(value)} />
        ))}
      </View>
      <Card>
        {templates.map((template, index) => (
          <TemplateRow
            key={template.id}
            template={template}
            trainingDayCount={trainingDayCount}
            divided={index > 0}
            onPress={() => onSelect(template.id)}
          />
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
