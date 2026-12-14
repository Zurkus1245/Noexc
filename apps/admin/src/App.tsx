import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { errorMessage, fetchMe } from "./api";
import { CoachesScreen } from "./screens/CoachesScreen";
import { CasesScreen } from "./screens/CasesScreen";
import { SecurityScreen } from "./screens/SecurityScreen";
import { MetricsScreen } from "./screens/MetricsScreen";
import { SignInScreen } from "./screens/SignInScreen";
import { UsersScreen } from "./screens/UsersScreen";
import { endSession, isSignedIn, onSessionChange } from "./session";

const TABS = [
  { id: "metrics", label: "Метрики", Screen: MetricsScreen },
  { id: "coaches", label: "Заявки тренеров", Screen: CoachesScreen },
  { id: "cases", label: "Обращения", Screen: CasesScreen },
  { id: "users", label: "Пользователи", Screen: UsersScreen },
  { id: "security", label: "Безопасность", Screen: SecurityScreen },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function App() {
  const signedIn = useSyncExternalStore(onSessionChange, isSignedIn);
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!signedIn) queryClient.clear();
  }, [signedIn, queryClient]);
  return signedIn ? <Shell /> : <SignInScreen />;
}

function Shell() {
  const [tab, setTab] = useState<TabId>("metrics");
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  if (me.isPending) return <p className="center muted">Загрузка…</p>;
  if (me.isError) return <p className="center error">{errorMessage(me.error)}</p>;
  const { Screen } = TABS.find((item) => item.id === tab) ?? TABS[0];
  return (
    <div className="shell">
      <header className="header">
        <nav className="tabs" aria-label="Разделы">
          {TABS.map((item) => (
            <button
              key={item.id}
              className={item.id === tab ? "tab active" : "tab"}
              aria-current={item.id === tab}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="who">
          <span className="muted">{me.data.email}</span>
          <button className="secondary" onClick={endSession}>
            Выйти
          </button>
        </div>
      </header>
      <main className="main">
        <Screen />
      </main>
    </div>
  );
}
