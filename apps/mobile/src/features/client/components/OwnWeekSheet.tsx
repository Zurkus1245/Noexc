import type { CalendarEntry, LocalDate } from '@noexcuse/contracts';
import { ClearDaySheet } from './ClearDaySheet';
import { DayMenuSheet } from './DayMenuSheet';
import { PickWorkoutSheet } from './PickWorkoutSheet';
import { TemplateSheet } from './TemplateSheet';
import { templateById } from '../lib/own-week';

// One sheet of the own week at a time; the next one replaces the current one (prototype openSheet).
export type OwnSheet =
  | { readonly kind: 'pick'; readonly date: LocalDate }
  | { readonly kind: 'template'; readonly templateId: string; readonly date: LocalDate | null }
  | { readonly kind: 'menu'; readonly entry: CalendarEntry }
  | { readonly kind: 'clear'; readonly entry: CalendarEntry };

interface OwnWeekSheetProps {
  readonly sheet: OwnSheet;
  readonly today: LocalDate;
  readonly trainingDays: readonly number[];
  readonly onChange: (sheet: OwnSheet | null) => void;
}

export function OwnWeekSheet({ sheet, today, trainingDays, onChange }: OwnWeekSheetProps) {
  const close = () => onChange(null);
  switch (sheet.kind) {
    case 'pick':
      return (
        <PickWorkoutSheet
          date={sheet.date}
          trainingDayCount={trainingDays.length}
          onSelectTemplate={(templateId) => onChange({ kind: 'template', templateId, date: sheet.date })}
          onClose={close}
        />
      );
    case 'template': {
      const template = templateById(sheet.templateId);
      if (template === undefined) return null;
      const { date } = sheet;
      return (
        <TemplateSheet
          template={template}
          date={date}
          trainingDays={trainingDays}
          today={today}
          onBack={date === null ? undefined : () => onChange({ kind: 'pick', date })}
          onClose={close}
        />
      );
    }
    case 'menu':
      return (
        <DayMenuSheet
          entry={sheet.entry}
          onChangeTemplate={() => onChange({ kind: 'pick', date: sheet.entry.date })}
          onRemove={() => onChange({ kind: 'clear', entry: sheet.entry })}
          onClose={close}
        />
      );
    case 'clear':
      return <ClearDaySheet entry={sheet.entry} onClose={close} />;
  }
}
