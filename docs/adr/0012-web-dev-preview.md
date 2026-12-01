# 0012 Browser preview of the mobile app for development

Status: accepted (founder approval, 2026-12-01: «Да, ставь»). Development tool only; the product stays iOS/Android.

## Context
The founder reviews screens on a computer without a phone emulator. Expo can render the same app in a browser
(`expo start --web`) once its web packages are installed. Two things stood in the way: the API has no CORS (a browser
page on another port cannot call it), and the access token lives in SecureStore, which has no web implementation.

## Decision
- Mobile adds `react-dom`, `react-native-web`, `@expo/metro-runtime` (MIT, maintained by Meta/Expo, the documented way
  to run Expo on web; no native code, not shipped in the iOS/Android binaries). Alternatives: Android emulator (needs
  Android Studio on every reviewer's machine), Expo Go on a phone (needs the phone and a LAN-reachable API).
- Token storage is a platform adapter: `token-storage.ts` (SecureStore, native) and `token-storage.web.ts` (memory only).
  Browser storage is not secure storage, so the web preview never persists the token; a reload signs out.
- API: `DEV_WEB_ORIGINS` (comma-separated) enables CORS for those origins only. Config refuses it unless
  `NODE_ENV=development` and every origin is an http(s) loopback origin. Unset (the default and every non-dev
  environment): no CORS, as before. Allowed request headers: `Authorization`, `Content-Type`, `Idempotency-Key`.

## Consequences
- Web is a preview, not a supported platform: no web CI build, no web-specific features or fixes beyond what is needed
  to render. Native-only APIs used later need a `.web.ts` counterpart or a guard.
- The preview uses the local dev login only (`EXPO_PUBLIC_AUTH_MODE=local`).
