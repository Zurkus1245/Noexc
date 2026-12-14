import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { endAdminSession, errorMessage, fetchOperators, fetchSessions, regenerateBackupCodes, resetOperator } from "../api";
import { AUTH_MODE } from "../env";
import { formatDateTime } from "../labels";

// ADR 0023: backup codes, own admin sessions, and a reset of a colleague's authenticator.
export function SecurityScreen() {
  return (
    <>
      <BackupCodes />
      {AUTH_MODE === "email" && <Sessions />}
      <Operators />
    </>
  );
}

function BackupCodes() {
  const queryClient = useQueryClient();
  const regenerate = useMutation({
    mutationFn: regenerateBackupCodes,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["operators"] }),
  });
  const confirmAndRun = () => {
    if (window.confirm("Старые резервные коды перестанут работать. Создать новые?")) regenerate.mutate();
  };

  return (
    <section className="card">
      <h2>Резервные коды</h2>
      <p className="muted">
        Десять одноразовых кодов на случай, если телефон с аутентификатором потерян. Каждый работает один раз. Сохраните их
        вне компьютера: на бумаге или в менеджере паролей.
      </p>
      {regenerate.isSuccess && (
        <>
          <p className="error">Коды показаны один раз. Сохраните их сейчас.</p>
          <ul className="codes">
            {regenerate.data.backupCodes.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ul>
        </>
      )}
      {regenerate.isError && <p className="error">{errorMessage(regenerate.error)}</p>}
      <button disabled={regenerate.isPending} onClick={confirmAndRun}>
        Создать новые коды
      </button>
    </section>
  );
}

function Sessions() {
  const queryClient = useQueryClient();
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: fetchSessions });
  const end = useMutation({
    mutationFn: endAdminSession,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["sessions"] }),
  });

  return (
    <section className="card">
      <h2>Мои входы</h2>
      {sessions.isPending && <p className="muted">Загрузка…</p>}
      {sessions.isError && <p className="error">{errorMessage(sessions.error)}</p>}
      {sessions.isSuccess && (
        <table>
          <thead>
            <tr>
              <th>Вход</th>
              <th>Последняя активность</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {sessions.data.items.map((item) => (
              <tr key={item.id}>
                <td>{formatDateTime(item.createdAt)}</td>
                <td>{formatDateTime(item.lastUsedAt)}</td>
                <td>
                  <button className="secondary" disabled={end.isPending} onClick={() => end.mutate(item.id)}>
                    Завершить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {end.isError && <p className="error">{errorMessage(end.error)}</p>}
    </section>
  );
}

function Operators() {
  const queryClient = useQueryClient();
  const operators = useQuery({ queryKey: ["operators"], queryFn: fetchOperators });
  const reset = useMutation({
    mutationFn: resetOperator,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["operators"] }),
  });
  const confirmAndReset = (id: string, email: string | null) => {
    const question = `Сбросить аутентификатор ${email ?? "оператора"}? Его входы завершатся, старые коды перестанут работать.`;
    if (window.confirm(question)) reset.mutate(id);
  };

  return (
    <section className="card">
      <h2>Операторы</h2>
      <p className="muted">
        Если коллега потерял телефон и резервные коды, сбросьте ему доступ. Новый ключ и коды передайте лично, не в мессенджере.
      </p>
      {operators.isPending && <p className="muted">Загрузка…</p>}
      {operators.isError && <p className="error">{errorMessage(operators.error)}</p>}
      {operators.isSuccess && (
        <table>
          <thead>
            <tr>
              <th>Почта</th>
              <th>Добавлен</th>
              <th>Резервных кодов</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {operators.data.items.map((item) => (
              <tr key={item.id}>
                <td>
                  {item.email ?? "—"}
                  {item.isMe && " (вы)"}
                </td>
                <td>{formatDateTime(item.createdAt)}</td>
                <td>{item.backupCodesLeft}</td>
                <td>
                  {!item.isMe && (
                    <button className="secondary" disabled={reset.isPending} onClick={() => confirmAndReset(item.id, item.email)}>
                      Сбросить
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {reset.isError && <p className="error">{errorMessage(reset.error)}</p>}
      {reset.isSuccess && (
        <div className="reset-result">
          <p className="error">Показано один раз. Передайте лично.</p>
          <p>
            Ключ для приложения-аутентификатора: <code>{reset.data.secret}</code>
          </p>
          <ul className="codes">
            {reset.data.backupCodes.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
