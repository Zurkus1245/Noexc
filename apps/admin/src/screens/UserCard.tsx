import { BLOCK_REASON_MAX_LENGTH } from "@noexcuse/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { blockUser, errorMessage, fetchUser, unblockUser } from "../api";
import {
  APPROVAL_LABELS,
  AUDIT_LABELS,
  CONSENT_LABELS,
  formatDate,
  formatDateTime,
  labelOf,
  ROLE_LABELS,
  SPECIALIZATION_LABELS,
} from "../labels";

// The support card (ADR 0021): who the person is to the service and counts of activity, never its content.
export function UserCard({ userId, onClose }: { userId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const card = useQuery({ queryKey: ["user", userId], queryFn: () => fetchUser(userId) });
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["user", userId] }),
      queryClient.invalidateQueries({ queryKey: ["users"] }),
    ]);
  const block = useMutation({
    mutationFn: () => blockUser(userId, reason.trim()),
    onSuccess: () => setReason(""),
    onSettled: refresh,
  });
  const unblock = useMutation({ mutationFn: () => unblockUser(userId), onSettled: refresh });

  return (
    <aside className="card usercard" aria-label="Карточка пользователя">
      <div className="toolbar">
        <h2>{card.data?.displayName ?? "Пользователь"}</h2>
        <button className="secondary" onClick={onClose}>
          Закрыть
        </button>
      </div>
      {card.isPending && <p className="muted">Загрузка…</p>}
      {card.isError && <p className="error">{errorMessage(card.error)}</p>}
      {card.isSuccess && (
        <>
          {card.data.blockedAt !== null && (
            <p className="banner">
              Заблокирован {formatDateTime(card.data.blockedAt)}. Причина: {card.data.blockReason}
            </p>
          )}
          <dl className="facts">
            <dt>Почта</dt>
            <dd>{card.data.email ?? "—"}</dd>
            <dt>Роль</dt>
            <dd>
              {labelOf(ROLE_LABELS, card.data.role)}
              {card.data.coachApproval !== null &&
                ` · ${labelOf(APPROVAL_LABELS, card.data.coachApproval)}`}
            </dd>
            {card.data.coachProfile !== null && (
              <>
                <dt>Направления</dt>
                <dd>
                  {card.data.coachProfile.specializations
                    .map((code) => labelOf(SPECIALIZATION_LABELS, code))
                    .join(", ")}{" "}
                  · стаж {card.data.coachProfile.experienceYears} л.
                </dd>
              </>
            )}
            <dt>Регистрация</dt>
            <dd>{formatDate(card.data.createdAt)}</dd>
            <dt>Согласия</dt>
            <dd>
              {card.data.consents.map((type) => labelOf(CONSENT_LABELS, type)).join(", ") || "—"}
            </dd>
            <dt>{card.data.role === "coach" ? "Активные клиенты" : "Тренер"}</dt>
            <dd>
              {card.data.role === "coach"
                ? card.data.activeLinks
                : card.data.activeLinks > 0
                  ? "есть"
                  : "без тренера"}
            </dd>
            {card.data.role === "client" && (
              <>
                <dt>Тренировок за 30 дней</dt>
                <dd>{card.data.completedWorkouts30Days}</dd>
              </>
            )}
          </dl>

          {card.data.blockedAt === null ? (
            <form
              className="block-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (
                  reason.trim() !== "" &&
                  window.confirm(
                    `Заблокировать ${card.data.displayName}? Все сессии будут завершены.`,
                  )
                )
                  block.mutate();
              }}
            >
              <label>
                Причина блокировки (видна только админам)
                <input
                  value={reason}
                  maxLength={BLOCK_REASON_MAX_LENGTH}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <button
                className="danger"
                type="submit"
                disabled={reason.trim() === "" || block.isPending}
              >
                Заблокировать
              </button>
            </form>
          ) : (
            <button disabled={unblock.isPending} onClick={() => unblock.mutate()}>
              Разблокировать
            </button>
          )}
          {(block.isError || unblock.isError) && (
            <p className="error">{errorMessage(block.error ?? unblock.error)}</p>
          )}

          <h3>Действия админов</h3>
          {card.data.adminActions.length === 0 ? (
            <p className="muted">Нет.</p>
          ) : (
            <table>
              <tbody>
                {card.data.adminActions.map((entry) => (
                  <tr key={`${entry.at}-${entry.action}`}>
                    <td>{labelOf(AUDIT_LABELS, entry.action)}</td>
                    <td className="muted">{entry.operatorEmail ?? "—"}</td>
                    <td className="muted">{formatDateTime(entry.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </aside>
  );
}
