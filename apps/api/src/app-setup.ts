import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppLogger } from './common/logging/app-logger';
import { requestContext } from './common/request/request-context';
import { securityHeaders } from './common/request/security-headers';
import { type AppConfig, CONFIG } from './config/config';

export const API_PREFIX = 'v1';

// Request headers the app sends; the browser preview may send nothing else.
const WEB_ALLOWED_HEADERS = ['Authorization', 'Content-Type', 'Idempotency-Key'];

// Shared by the server entrypoint and the e2e harness so both serve the same HTTP surface.
export function configureApp(app: NestExpressApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  const { devWebOrigins, trustProxyHops, admin } = app.get<AppConfig>(CONFIG);
  // request.ip feeds the per-IP rate limits: behind N proxies it must be the address the outermost one saw, never
  // the proxy itself (one shared bucket for everyone) nor a client-supplied X-Forwarded-For (a free bypass).
  app.set('trust proxy', trustProxyHops);
  // The development browser preview (ADR 0012; refused outside development) and the admin page (ADR 0020).
  const adminOrigins = admin?.webOrigin ? [admin.webOrigin] : [];
  const webOrigins = [...devWebOrigins, ...adminOrigins];
  if (webOrigins.length > 0) app.enableCors({ origin: webOrigins, allowedHeaders: WEB_ALLOWED_HEADERS, credentials: false });
  app.use(securityHeaders());
  app.use(requestContext(app.get(AppLogger)));
}
