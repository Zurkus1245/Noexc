import type { Role } from "@noexcuse/contracts";
import { useInfiniteQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { errorMessage, fetchUsers } from "../api";
import { UserCard } from "./UserCard";
import { APPROVAL_LABELS, CONSENT_LABELS, formatDate, labelOf, ROLE_LABELS } from "../labels";

const PAGE_SIZE = 50;

// Who uses the service and which consents are in force; never health data (ADR 0020). A search is audited.
export function UsersScreen() {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState<string | undefined>(undefined);
  const [role, setRole] = useState<Role | undefined>(undefined);
  const [openId, setOpenId] = useState<string | null>(null);
  const users = useInfiniteQuery({
    queryKey: ["users", query, role],
    queryFn: ({ pageParam }) => fetchUsers({ query, role, limit: PAGE_SIZE, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

  const search = (event: FormEvent) => {
    event.preventDefault();
    setQuery(draft.trim() === "" ? undefined : draft.trim());
  };
  const items = users.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className={openId === null ? "" : "split"}>
      <section className="card">
        <form className="toolbar" onSubmit={search}>
          <h2>Пользователи</h2>
          <input
            type="search"
            placeholder="Имя или почта"
            aria-label="Имя или почта"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <select
            aria-label="Роль"
            value={role ?? ""}
            onChange={(e) => setRole(e.target.value === "" ? undefined : (e.target.value as Role))}
          >
            <option value="">Все роли</option>
            <option value="client">Клиенты</option>
            <option value="coach">Тренеры</option>
          </select>
          <button type="submit">Найти</button>
        </form>
        {users.isPending && <p className="muted">Загрузка…</p>}
        {users.isError && <p className="error">{errorMessage(users.error)}</p>}
        {users.isSuccess && items.length === 0 && <p className="muted">Никого не нашлось.</p>}
        {items.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Имя</th>
                <th>Почта</th>
                <th>Роль</th>
                <th>Согласия</th>
                <th>Регистрация</th>
              </tr>
            </thead>
            <tbody>
              {items.map((user) => (
                <tr key={user.id} className={user.id === openId ? "row selected" : "row"}>
                  <td>
                    <button className="link" onClick={() => setOpenId(user.id)}>
                      {user.displayName}
                    </button>
                    {user.blockedAt !== null && <span className="badge">заблокирован</span>}
                  </td>
                  <td>{user.email ?? "—"}</td>
                  <td>
                    {labelOf(ROLE_LABELS, user.role)}
                    {user.coachApproval !== null && (
                      <span className="muted">
                        {" "}
                        · {labelOf(APPROVAL_LABELS, user.coachApproval)}
                      </span>
                    )}
                  </td>
                  <td>
                    {user.consents.map((type) => labelOf(CONSENT_LABELS, type)).join(", ") || "—"}
                  </td>
                  <td>{formatDate(user.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {users.hasNextPage && (
          <button
            className="secondary"
            disabled={users.isFetchingNextPage}
            onClick={() => void users.fetchNextPage()}
          >
            {users.isFetchingNextPage ? "Загрузка…" : "Показать ещё"}
          </button>
        )}
      </section>
      {openId !== null && <UserCard userId={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
