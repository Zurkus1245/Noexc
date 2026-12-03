import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Sheet, Text, TextField } from '@noexcuse/ui';
import { CLIENT_FLAG_MAX_LENGTH, ClientFlagSchema, SetClientFlagRequestSchema } from '@noexcuse/contracts';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useSetClientFlag } from '../hooks/useCoachActions';

interface FlagSheetProps {
  readonly visible: boolean;
  readonly clientId: string;
  readonly flag: string | null;
  readonly onClose: () => void;
}

// Saving sets a flag; clearing it is the banner's job, so an empty text is refused here (the contract's null is not
// reachable from this form). The text is trimmed and limited by the contract schema.
const FlagFormSchema = SetClientFlagRequestSchema.extend({ text: ClientFlagSchema });

export function FlagSheet({ visible, clientId, flag, onClose }: FlagSheetProps) {
  const setFlag = useSetClientFlag(clientId);
  const form = useForm<{ text: string }>({
    resolver: zodResolver(FlagFormSchema),
    defaultValues: { text: flag ?? '' },
  });
  // The sheet stays mounted while hidden: each opening starts from the flag as it is now.
  useEffect(() => {
    if (visible) form.reset({ text: flag ?? '' });
  }, [visible, flag, form]);
  const submit = form.handleSubmit(({ text }) => setFlag.mutate(text, { onSuccess: onClose }));
  const error = form.formState.errors.text;

  return (
    <Sheet visible={visible} title={t('flag.title')} onClose={onClose}>
      <Text tone="muted">{t('flag.hint')}</Text>
      <Controller
        control={form.control}
        name="text"
        render={({ field }) => (
          <TextField
            label={t('flag.title')}
            placeholder={t('flag.placeholder')}
            value={field.value ?? ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            maxLength={CLIENT_FLAG_MAX_LENGTH}
            error={error === undefined ? undefined : t('form.invalid')}
          />
        )}
      />
      {setFlag.isError ? <ApiErrorBanner error={setFlag.error} /> : null}
      <Button label={t('flag.save')} loading={setFlag.isPending} onPress={() => void submit()} />
    </Sheet>
  );
}
