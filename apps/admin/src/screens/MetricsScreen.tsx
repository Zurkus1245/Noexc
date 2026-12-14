import { ADMIN_METRIC_MIN_GROUP } from "@noexcuse/contracts";
import { useQuery } from "@tanstack/react-query";
import { errorMessage, fetchMetrics } from "../api";
import { EVENT_LABELS, labelOf } from "../labels";

export function MetricsScreen() {
  const metrics = useQuery({ queryKey: ["metrics"], queryFn: fetchMetrics });
  if (metrics.isPending) return <p className="muted">Загрузка…</p>;
  if (metrics.isError) return <p className="error">{errorMessage(metrics.error)}</p>;
  const { users, signUps, beta, cases, events30Days } = metrics.data;
  const openCases = Object.values(cases.open).reduce((sum, count) => sum + count, 0);
  const events = Object.entries(events30Days);
  return (
    <>
      <section className="tiles">
        <Tile
          label="Активные клиенты за 7 дней — главная метрика"
          value={beta.weeklyActiveClients}
          accent
        />
        <Tile label="Часов до первой тренировки (медиана)" value={beta.medianHoursToFirstWorkout} />
        <Tile label="Вернулись на 2-й неделе" value={percent(beta.week1Retention)} />
        <Tile label="Активные тренеры" value={percent(beta.activeCoachShare)} />
        <Tile
          label="Активных клиентов на тренера (медиана)"
          value={beta.medianActiveClientsPerCoach}
        />
      </section>
      <p className="muted note">
        «Мало данных» — в группе меньше {ADMIN_METRIC_MIN_GROUP} человек.
      </p>
      <section className="tiles">
        <Tile label="Клиенты" value={users.clients} />
        <Tile label="Тренеры" value={users.coaches} />
        <Tile
          label="Заявки на проверке"
          value={users.pendingCoaches}
          accent={users.pendingCoaches > 0}
        />
        <Tile label="Открытые обращения" value={openCases} />
        <Tile label="Просрочено по 152-ФЗ" value={cases.overdue} accent={cases.overdue > 0} />
        <Tile label="Регистрации за 7 дней" value={signUps.last7Days} />
        <Tile label="Регистрации за 30 дней" value={signUps.last30Days} />
      </section>
      <section className="card">
        <h2>События за 30 дней</h2>
        {events.length === 0 ? (
          <p className="muted">Событий пока нет.</p>
        ) : (
          <table>
            <tbody>
              {events.map(([type, count]) => (
                <tr key={type}>
                  <td>{labelOf(EVENT_LABELS, type)}</td>
                  <td className="num">{count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

const percent = (share: number | null): string | null =>
  share === null ? null : `${Math.round(share * 100)}%`;

function Tile({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: number | string | null;
  accent?: boolean;
}) {
  return (
    <div className={accent ? "tile accent" : "tile"}>
      <span className={value === null ? "tile-value muted" : "tile-value"}>
        {value ?? "Мало данных"}
      </span>
      <span className="muted">{label}</span>
    </div>
  );
}
