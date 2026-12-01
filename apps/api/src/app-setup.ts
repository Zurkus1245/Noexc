import type { INestApplication } from '@nestjs/common';
import { AppLogger } from './common/logging/app-logger';
import { requestContext } from './common/request/request-context';
import { securityHeaders } from './common/request/security-headers';
import { type AppConfig, CONFIG } from './config/config';

export const API_PREFIX = 'v1';

// Request headers the app sends; the browser preview may send nothing else.
const WEB_ALLOWED_HEADERS = ['Authorization', 'Content-Type', 'Idempotency-Key'];

// Shared by the server entrypoint and the e2e harness so both serve the same HTTP surface.
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  const { devWebOrigins } = app.get<AppConfig>(CONFIG);
  // Only the development browser preview (ADR 0012); the config refuses these origins outside development.
  if (devWebOrigins.length > 0) app.enableCors({ origin: devWebOrigins, allowedHeaders: WEB_ALLOWED_HEADERS, credentials: false });
  app.use(securityHeaders());
  app.use(requestContext(app.get(AppLogger)));
}
