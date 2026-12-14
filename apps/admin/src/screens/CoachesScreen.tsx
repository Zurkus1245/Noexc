import { COACH_APPROVALS, type CoachDecision } from "@noexcuse/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { decideCoach, errorMessage, fetchCoaches } from "../api";
import {
  APPROVAL_FILTER_LABELS,
  APPROVAL_LABELS,
  formatDate,
  labelOf,
  SPECIALIZATION_LABELS,
} from "../labels";

type Approval = (typeof COACH_APPROVALS)[number];

// ADR 0019: only a pending application can be approved or rejected.
export function CoachesScreen() {
  const [approval, setApproval] = useState<Approval>("pending");
  const queryClient = useQueryClient();
  const coaches = useQuery({
    queryKey: ["coaches", approval],
    queryFn: () => fetchCoaches(approval),
  });
  const decide = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: CoachDecision }) =>
      decideCoach(id, decision),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["coaches"] }),
        queryClient.invalidateQueries({ queryKey: ["metrics"] }),
      ]),
  });

  return (
    <section className="card">
      <div className="toolbar">
        <h2>Заявки тренеров</h2>
        <div className="segmented" role="group" aria-label="Статус заявки">
          {COACH_APPROVALS.map((value) => (
            <button
              key={value}
              className={value === approval ? "active" : ""}
              aria-pressed={value === approval}
              onClick={() => setApproval(value)}
            >
              {APPROVAL_FILTER_LABELS[value]}
            </button>
          ))}
        </div>
      </div>
      {decide.isError && (
        <p className="error" role="alert">
          {errorMessage(decide.error)}
        </p>
      )}
      {coaches.isPending && <p className="muted">Загрузка…</p>}
      {coaches.isError && <p className="error">{errorMessage(coaches.error)}</p>}
      {coaches.isSuccess && coaches.data.items.length === 0 && <p className="muted">Заявок нет.</p>}
      {coaches.isSuccess && coaches.data.items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Имя</th>
              <th>Почта</th>
              <th>Направления</th>
              <th className="num">Стаж</th>
              <th>Подана</th>
              <th>{approval === "pending" ? "Решение" : "Статус"}</th>
            </tr>
          </thead>
          <tbody>
            {coaches.data.items.map((coach) => (
              <tr key={coach.id}>
                <td>{coach.displayName}</td>
                <td>{coach.email ?? "—"}</td>
                <td>
                  {coach.profile?.specializations
                    .map((code) => labelOf(SPECIALIZATION_LABELS, code))
                    .join(", ") || "не заполнено"}
                </td>
                <td className="num">
                  {coach.profile === null ? "—" : `${coach.profile.experienceYears} л.`}
                </td>
                <td>{formatDate(coach.createdAt)}</td>
                <td>
                  {coach.approval === "pending" ? (
                    <div className="actions">
                      <button
                        disabled={decide.isPending}
                        onClick={() => decide.mutate({ id: coach.id, decision: "approved" })}
                      >
                        Одобрить
                      </button>
                      <button
                        className="danger"
                        disabled={decide.isPending}
                        onClick={() =>
                          window.confirm(`Отклонить заявку: ${coach.displayName}?`) &&
                          decide.mutate({ id: coach.id, decision: "rejected" })
                        }
                      >
                        Отклонить
                      </button>
                    </div>
                  ) : (
                    labelOf(APPROVAL_LABELS, coach.approval)
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
