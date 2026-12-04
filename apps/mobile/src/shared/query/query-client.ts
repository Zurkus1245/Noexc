import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';

const QUERY_RETRY_COUNT = 1;

export const queryClient = new QueryClient({
  defaultOptions: {
    // 'always': without network a request fails with an explicit error. The default pauses it in the browser, and a
    // paused write looks like one still being saved (CLAUDE.md §6).
    queries: { retry: QUERY_RETRY_COUNT, networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
});

// Refetch stale server data when the app returns to the foreground (no realtime in MVP).
focusManager.setEventListener((onFocus) => {
  const subscription = AppState.addEventListener('change', (status: AppStateStatus) => {
    onFocus(status === 'active');
  });
  return () => {
    subscription.remove();
  };
});
