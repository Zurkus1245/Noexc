import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { darkColors } from "@noexcuse/ui/tokens";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

// Colours come from the shared tokens (dark palette, ADR 0007), exposed to the stylesheet as CSS variables.
for (const [name, value] of Object.entries(darkColors))
  document.documentElement.style.setProperty(`--${name}`, value);

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: true } },
});
const root = document.getElementById("root");
if (root === null) throw new Error("No #root element");

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
