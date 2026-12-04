import { Button, Card, Text } from '@noexcuse/ui';
import { t } from '../i18n';

interface EditConflictProps {
  readonly baseVersion: number;
  readonly currentVersion: number;
  // What the newer version holds, line by line, so the choice is informed.
  readonly changes: readonly string[];
  readonly saving: boolean;
  readonly onKeepMine: () => void;
  readonly onTakeCurrent: () => void;
}

// Someone saved a newer version while this one was being edited. Nothing is merged or dropped on its own: the draft
// stays on screen until the user picks one of the two.
export function EditConflict({ baseVersion, currentVersion, changes, saving, onKeepMine, onTakeCurrent }: EditConflictProps) {
  const current = String(currentVersion);
  return (
    <Card>
      <Text variant="heading" accessibilityRole="alert">
        {t('conflict.title')}
      </Text>
      <Text>{t('conflict.body', { current, base: String(baseVersion) })}</Text>
      {changes.map((change, index) => (
        <Text key={index} tone="muted">
          {change}
        </Text>
      ))}
      <Text tone="danger">{t('conflict.warning', { current })}</Text>
      <Button label={t('conflict.takeCurrent', { current })} variant="secondary" disabled={saving} onPress={onTakeCurrent} />
      <Button label={t('conflict.keepMine')} variant="danger" loading={saving} onPress={onKeepMine} />
    </Card>
  );
}
