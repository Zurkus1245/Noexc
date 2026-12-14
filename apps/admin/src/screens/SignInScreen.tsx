import { BackupCodeSchema, EmailAddressSchema, SIGN_IN_CODE_LENGTH, TOTP_CODE_LENGTH } from "@noexcuse/contracts";
import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { errorMessage, type SecondFactor, sendEmailCode, signIn, signInLocal } from "../api";
import { AUTH_MODE } from "../env";

const digitsOnly = (value: string, length: number) => value.replace(/\D/g, "").slice(0, length);

// Email code, then the authenticator code (ADR 0020). Development skips the email step.
export function SignInScreen() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [totp, setTotp] = useState("");
  const [backupCode, setBackupCode] = useState("");
  const [useBackup, setUseBackup] = useState(false);
  const factor: SecondFactor = useBackup ? { backupCode } : { totp };
  const [codeSent, setCodeSent] = useState(AUTH_MODE === "local");

  const sendCode = useMutation({
    mutationFn: () => sendEmailCode(EmailAddressSchema.parse(email)),
    onSuccess: () => setCodeSent(true),
  });
  const open = useMutation({
    mutationFn: () =>
      AUTH_MODE === "local"
        ? signInLocal(email.trim().toLowerCase(), factor)
        : signIn(email.trim().toLowerCase(), code, factor),
  });

  const emailValid = EmailAddressSchema.safeParse(email).success;
  const ready =
    emailValid &&
    (useBackup ? BackupCodeSchema.safeParse(backupCode).success : totp.length === TOTP_CODE_LENGTH) &&
    (AUTH_MODE === "local" || code.length === SIGN_IN_CODE_LENGTH);
  const failure = sendCode.error ?? open.error;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!codeSent) sendCode.mutate();
    else if (ready) open.mutate();
  };

  return (
    <form className="card signin" onSubmit={submit}>
      <h1>Вход</h1>
      <label>
        Почта
        <input
          type="email"
          autoComplete="username"
          value={email}
          disabled={codeSent && AUTH_MODE === "email"}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      {codeSent && AUTH_MODE === "email" && (
        <label>
          Код из письма
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(digitsOnly(e.target.value, SIGN_IN_CODE_LENGTH))}
          />
        </label>
      )}
      {codeSent && useBackup && (
        <label>
          Резервный код
          <input autoComplete="off" value={backupCode} onChange={(e) => setBackupCode(e.target.value.slice(0, 9))} />
        </label>
      )}
      {codeSent && !useBackup && (
        <label>
          Код из приложения-аутентификатора
          <input
            inputMode="numeric"
            autoComplete="off"
            value={totp}
            onChange={(e) => setTotp(digitsOnly(e.target.value, TOTP_CODE_LENGTH))}
          />
        </label>
      )}
      {codeSent && (
        <button type="button" className="link" onClick={() => setUseBackup(!useBackup)}>
          {useBackup ? "Ввести код из приложения" : "Нет телефона? Войти по резервному коду"}
        </button>
      )}
      {failure !== null && (
        <p className="error" role="alert">
          {errorMessage(failure)}
        </p>
      )}
      {codeSent ? (
        <button type="submit" disabled={!ready || open.isPending}>
          {open.isPending ? "Проверяем…" : "Войти"}
        </button>
      ) : (
        <button type="submit" disabled={!emailValid || sendCode.isPending}>
          {sendCode.isPending ? "Отправляем…" : "Получить код"}
        </button>
      )}
      {codeSent && AUTH_MODE === "email" && (
        <button
          type="button"
          className="link"
          onClick={() => {
            setCodeSent(false);
            setCode("");
            setTotp("");
          }}
        >
          Другая почта или новый код
        </button>
      )}
    </form>
  );
}
