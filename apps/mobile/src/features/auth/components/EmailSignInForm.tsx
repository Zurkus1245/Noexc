import { zodResolver } from '@hookform/resolvers/zod';
import {
  EmailCodeRequestSchema,
  EmailSessionRequestSchema,
  SIGN_IN_CODE_LENGTH,
  SIGN_IN_CODE_TTL_MINUTES,
  type EmailCodeRequest,
  type EmailSessionRequest,
} from '@noexcuse/contracts';
import { Button, Text, TextField } from '@noexcuse/ui';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { useOpenEmailSession, useSendEmailCode } from '../hooks/useEmailSignIn';

// Two steps: the address, then the code sent to it. The address is kept between them so a new code needs no retyping.
export function EmailSignInForm() {
  const [email, setEmail] = useState<string | null>(null);
  const sendCode = useSendEmailCode();
  const request = (address: string) => sendCode.mutate(address, { onSuccess: () => setEmail(address) });

  if (email === null) return <EmailStep sendCode={sendCode} onSubmit={request} />;
  return (
    <CodeStep
      email={email}
      resend={sendCode}
      onResend={() => request(email)}
      onChangeEmail={() => {
        sendCode.reset();
        setEmail(null);
      }}
    />
  );
}

type SendCode = ReturnType<typeof useSendEmailCode>;

function EmailStep({ sendCode, onSubmit }: { readonly sendCode: SendCode; readonly onSubmit: (email: string) => void }) {
  const form = useForm<EmailCodeRequest>({ resolver: zodResolver(EmailCodeRequestSchema), defaultValues: { email: '' } });
  const submit = form.handleSubmit(({ email }) => onSubmit(email));

  return (
    <>
      <Controller
        control={form.control}
        name="email"
        render={({ field }) => (
          <TextField
            label={t('auth.emailLabel')}
            placeholder={t('auth.emailHint')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            error={form.formState.errors.email === undefined ? undefined : t('form.invalid')}
          />
        )}
      />
      {sendCode.isError ? <ApiErrorBanner error={sendCode.error} onRetry={() => void submit()} /> : null}
      <Button label={t('auth.sendCode')} loading={sendCode.isPending} onPress={() => void submit()} />
    </>
  );
}

interface CodeStepProps {
  readonly email: string;
  readonly resend: SendCode;
  readonly onResend: () => void;
  readonly onChangeEmail: () => void;
}

function CodeStep({ email, resend, onResend, onChangeEmail }: CodeStepProps) {
  const openSession = useOpenEmailSession();
  const form = useForm<EmailSessionRequest>({
    resolver: zodResolver(EmailSessionRequestSchema),
    defaultValues: { email, code: '' },
  });
  const submit = form.handleSubmit((values) => openSession.mutate(values));
  const resendCode = () => {
    openSession.reset();
    form.resetField('code');
    onResend();
  };

  return (
    <>
      <Text tone="muted">{t('auth.codeSent', { email, minutes: String(SIGN_IN_CODE_TTL_MINUTES) })}</Text>
      <Controller
        control={form.control}
        name="code"
        render={({ field }) => (
          <TextField
            label={t('auth.codeLabel')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            maxLength={SIGN_IN_CODE_LENGTH}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            error={form.formState.errors.code === undefined ? undefined : t('form.invalid')}
          />
        )}
      />
      {openSession.isError ? <ApiErrorBanner error={openSession.error} onRetry={() => void submit()} /> : null}
      {resend.isError ? <ApiErrorBanner error={resend.error} onRetry={resendCode} /> : null}
      <Button label={t('auth.signIn')} loading={openSession.isPending} onPress={() => void submit()} />
      <Button label={t('auth.resendCode')} variant="ghost" loading={resend.isPending} onPress={resendCode} />
      <Button label={t('auth.changeEmail')} variant="ghost" onPress={onChangeEmail} />
    </>
  );
}
