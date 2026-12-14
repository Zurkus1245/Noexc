import { defineConfig } from 'vite';

// Static page (ADR 0020). JSX follows tsconfig "react-jsx"; no React plugin, so no fast refresh in development.
export default defineConfig({
  server: { host: 'localhost' },
  // Workspace packages are source, not prebuilt dependencies: a change in contracts must reach the page without a cache.
  optimizeDeps: { exclude: ['@noexcuse/contracts', '@noexcuse/api-client', '@noexcuse/ui'] },
  build: { sourcemap: false },
});
