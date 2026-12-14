import {
  type AdminCase,
  CASE_KINDS,
  CASE_NOTE_MAX_LENGTH,
  CASE_TITLE_MAX_LENGTH,
  type CaseKind,
  type CaseStatus,
  SUBJECT_REQUEST_TYPES,
  type UpdateCaseRequest,
} from "@noexcuse/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { createCase, errorMessage, fetchCases, updateCase } from "../api";
import {
  CASE_KIND_LABELS,
  CASE_STATUS_LABELS,
  formatDateTime,
  labelOf,
  REQUEST_TYPE_LABELS,
} from "../labels";

const MS_PER_HOUR = 3_600_000;
const HOURS_PER_DAY = 24;
type RequestType = (typeof SUBJECT_REQUEST_TYPES)[number];

const NEW_CASE_TITLES: Record<CaseKind, string> = {
  complaint: "Новая жалоба",
  subject_request: "Новый запрос по 152-ФЗ",
  incident: "Новая утечка данных",
};

const HINTS: Record<CaseKind, string> = {
  complaint: "Жалобы от пользователей, пришедшие в поддержку.",
  subject_request:
    "Срок ответа — 30 дней с получения (ст. 14, 20 152-ФЗ). Сроки подтвердить у юриста.",
  incident:
    "Уведомить Роскомнадзор: первичное — 24 часа, итоговое — 72 часа с обнаружения (ч. 3.1 ст. 21).",
};

// Time left to a deadline, or how late it is; null when there is no deadline or it was met.
function countdown(
  dueAt: string | null,
  doneAt: string | null,
): { text: string; late: boolean } | null {
  if (dueAt === null || doneAt !== null) return null;
  const hours = Math.round((new Date(dueAt).getTime() - Date.now()) / MS_PER_HOUR);
  const span =
    Math.abs(hours) >= HOURS_PER_DAY
      ? `${Math.round(Math.abs(hours) / HOURS_PER_DAY)} дн.`
      : `${Math.abs(hours)} ч`;
  return hours < 0
    ? { text: `просрочено на ${span}`, late: true }
    : { text: `осталось ${span}`, late: false };
}

const localNow = (): string => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

// ADR 0022: complaints, 152-FZ requests and incidents, entered by hand, with their deadlines.
export function CasesScreen() {
  const [kind, setKind] = useState<CaseKind>("subject_request");
  const [status, setStatus] = useState<CaseStatus | undefined>(undefined);
  const cases = useQuery({
    queryKey: ["cases", kind, status],
    queryFn: () => fetchCases(kind, status),
  });

  return (
    <>
      <div className="segmented" role="group" aria-label="Тип обращения">
        {CASE_KINDS.map((value) => (
          <button
            key={value}
            className={value === kind ? "active" : ""}
            aria-pressed={value === kind}
            onClick={() => setKind(value)}
          >
            {CASE_KIND_LABELS[value]}
          </button>
        ))}
      </div>
      <p className="muted note-top">{HINTS[kind]}</p>
      <NewCaseForm kind={kind} />
      <section className="card">
        <div className="toolbar">
          <h2>{CASE_KIND_LABELS[kind]}</h2>
          <select
            aria-label="Статус"
            value={status ?? ""}
            onChange={(e) =>
              setStatus(e.target.value === "" ? undefined : (e.target.value as CaseStatus))
            }
          >
            <option value="">Незакрытые</option>
            <option value="open">Новые</option>
            <option value="in_progress">В работе</option>
            <option value="closed">Закрытые</option>
          </select>
        </div>
        {cases.isPending && <p className="muted">Загрузка…</p>}
        {cases.isError && <p className="error">{errorMessage(cases.error)}</p>}
        {cases.isSuccess && cases.data.items.length === 0 && <p className="muted">Ничего нет.</p>}
        {cases.isSuccess && cases.data.items.map((item) => <CaseRow key={item.id} item={item} />)}
      </section>
    </>
  );
}

function NewCaseForm({ kind }: { kind: CaseKind }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [requestType, setRequestType] = useState<RequestType>("access");
  const [openedAt, setOpenedAt] = useState(localNow);
  const create = useMutation({
    mutationFn: () =>
      createCase({
        kind,
        title: title.trim(),
        note: note.trim(),
        userId: null,
        requestType: kind === "subject_request" ? requestType : null,
        openedAt: new Date(openedAt).toISOString(),
      }),
    onSuccess: () => {
      setTitle("");
      setNote("");
      setOpenedAt(localNow());
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["cases"] }),
        queryClient.invalidateQueries({ queryKey: ["metrics"] }),
      ]),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (title.trim() !== "") create.mutate();
  };

  return (
    <form className="card case-form" onSubmit={submit}>
      <h2>{NEW_CASE_TITLES[kind]}</h2>
      <div className="row-fields">
        <label className="grow">
          Кратко
          <input
            value={title}
            maxLength={CASE_TITLE_MAX_LENGTH}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        {kind === "subject_request" && (
          <label>
            Что просят
            <select
              value={requestType}
              onChange={(e) => setRequestType(e.target.value as RequestType)}
            >
              {SUBJECT_REQUEST_TYPES.map((value) => (
                <option key={value} value={value}>
                  {REQUEST_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {kind === "incident" ? "Обнаружено" : "Получено"}
          <input
            type="datetime-local"
            value={openedAt}
            max={localNow()}
            onChange={(e) => setOpenedAt(e.target.value)}
          />
        </label>
      </div>
      <label>
        Заметка (без данных о здоровье)
        <textarea
          value={note}
          maxLength={CASE_NOTE_MAX_LENGTH}
          rows={2}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      {create.isError && <p className="error">{errorMessage(create.error)}</p>}
      <button type="submit" disabled={title.trim() === "" || create.isPending}>
        Добавить
      </button>
    </form>
  );
}

function CaseRow({ item }: { item: AdminCase }) {
  const queryClient = useQueryClient();
  const update = useMutation({
    mutationFn: (change: UpdateCaseRequest) => updateCase(item.id, change),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["cases"] }),
        queryClient.invalidateQueries({ queryKey: ["metrics"] }),
      ]),
  });
  const due = countdown(item.dueAt, item.kind === "incident" ? item.firstNoticeAt : item.closedAt);
  const finalDue = countdown(item.finalDueAt, item.finalNoticeAt);

  return (
    <article className="case">
      <div className="case-head">
        <strong>{item.title}</strong>
        <span className="pill">{labelOf(CASE_STATUS_LABELS, item.status)}</span>
        {item.requestType !== null && (
          <span className="pill">{labelOf(REQUEST_TYPE_LABELS, item.requestType)}</span>
        )}
        {due !== null && (
          <span className={due.late ? "pill late" : "pill"}>
            {item.kind === "incident" ? `24 ч: ${due.text}` : due.text}
          </span>
        )}
        {finalDue !== null && (
          <span className={finalDue.late ? "pill late" : "pill"}>72 ч: {finalDue.text}</span>
        )}
      </div>
      <p className="muted case-meta">
        {item.kind === "incident" ? "Обнаружено" : "Получено"} {formatDateTime(item.openedAt)} ·{" "}
        {item.createdByEmail ?? "—"}
        {item.user !== null && ` · ${item.user.displayName}`}
        {item.firstNoticeAt !== null &&
          ` · первичное уведомление ${formatDateTime(item.firstNoticeAt)}`}
        {item.finalNoticeAt !== null && ` · итоговое ${formatDateTime(item.finalNoticeAt)}`}
      </p>
      {item.note !== "" && <p className="case-note">{item.note}</p>}
      <div className="actions">
        {item.status === "open" && (
          <button
            className="secondary"
            disabled={update.isPending}
            onClick={() => update.mutate({ status: "in_progress" })}
          >
            В работу
          </button>
        )}
        {item.kind === "incident" && item.firstNoticeAt === null && (
          <button
            className="secondary"
            disabled={update.isPending}
            onClick={() => update.mutate({ firstNoticeSent: true })}
          >
            Первичное отправлено
          </button>
        )}
        {item.kind === "incident" && item.finalNoticeAt === null && (
          <button
            className="secondary"
            disabled={update.isPending}
            onClick={() => update.mutate({ finalNoticeSent: true })}
          >
            Итоговое отправлено
          </button>
        )}
        {item.status !== "closed" ? (
          <button disabled={update.isPending} onClick={() => update.mutate({ status: "closed" })}>
            Закрыть
          </button>
        ) : (
          <button
            className="secondary"
            disabled={update.isPending}
            onClick={() => update.mutate({ status: "in_progress" })}
          >
            Открыть снова
          </button>
        )}
      </div>
      {update.isError && <p className="error">{errorMessage(update.error)}</p>}
    </article>
  );
}
