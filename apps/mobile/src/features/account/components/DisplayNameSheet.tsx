import { DISPLAY_NAME_MAX_LENGTH, DisplayNameSchema } from '@noexcuse/contracts';
import { Button, Sheet, Text, TextField } from '@noexcuse/ui';
import { useState } from 'react';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useUpdateName } from '../hooks/useAccountActions';

interface DisplayNameSheetProps {
  readonly visible: boolean;
  readonly currentName: string;
  readonly onClose: () => void;
}

export function DisplayNameSheet({ visible, currentName, onClose }: DisplayNameSheetProps) {
  return (
    <Sheet visible={visible} title={t('profile.nameSheetTitle')} onClose={onClose}>
      <NameForm currentName={currentName} onDone={onClose} />
    </Sheet>
  );
}

interface NameFormProps {
  readonly currentName: string;
  readonly onDone: () => void;
}

// Mounted only while the sheet is open, so every opening starts from the current name.
function NameForm({ currentName, onDone }: NameFormProps) {
  const [draft, setDraft] = useState(currentName);
  const updateName = useUpdateName();
  const parsed = DisplayNameSchema.safeParse(draft);
  const invalid = draft.trim().length > 0 && !parsed.success;

  const save = () => {
    if (!parsed.success) return;
    updateName.mutate(parsed.data, { onSuccess: onDone });
  };

  return (
    <>
      <Text tone="muted">{t('profile.nameHint')}</Text>
      <TextField
        label={t('onboarding.displayName')}
        value={draft}
        onChangeText={setDraft}
        maxLength={DISPLAY_NAME_MAX_LENGTH}
        autoComplete="name"
        error={invalid ? t('form.invalid') : undefined}
      />
      {updateName.isError ? <ApiErrorBanner error={updateName.error} onRetry={save} /> : null}
      <Button label={t('common.save')} disabled={!parsed.success} loading={updateName.isPending} onPress={save} />
      <Button label={t('common.cancel')} variant="ghost" onPress={onDone} />
    </>
  );
}
