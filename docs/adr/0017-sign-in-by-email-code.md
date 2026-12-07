# 0017 Sign-in: our own email code instead of a managed provider, Apple and Google

Status: accepted (founder approval, 2026-12-07), with `nodemailer`. The owner condition (decision 2) is still to be confirmed. It changes CLAUDE.md §3 (managed OIDC, Sign in with Apple), the
production part of ADR 0001, the auth line of ADR 0008, stage 4c and FR-AUTH-001/002. It answers D3 and the design half of O2.
Implemented 2026-12-07: server module `apps/api/src/modules/auth/email` (`AUTH_MODE=email`), sessions in
`auth/accounts`, phone sign-in screen and refresh in `apps/mobile` (`EXPO_PUBLIC_AUTH_MODE=email`). Not yet done: SMTP
provider, mail domain setup, App Review mailbox and the security review (backlog A1).
Legal readings are ours, from the text of the law and published commentary; a lawyer must confirm them before release.

## Context
- The plan was Apple, Google and an email code through an OIDC service hosted in Russia.
- **Apple and Google sign-in are not allowed for us.** 149-FZ art. 8 part 10 [1] obliges a Russian owner of an app to authorise
  users in Russia in one of four ways: a mobile phone number; ESIA (Gosuslugi); the state biometric system; or another information
  system that protects its data as art. 16 requires and is owned by a Russian citizen *without another citizenship*, or by a legal
  entity more than 50 % controlled by such persons or the state. Since 2026-07-07 a breach costs a legal entity 500–700 thousand
  roubles, an official 30–50 thousand, a citizen 10–20 thousand (KoAP art. 13.55, as reported in [2]).
- **A foreign mailbox as a login is considered allowed.** The published explanation is that the law controls the service that
  authorises, not the address typed in [2]. Commentators are not unanimous and we found no statement by the regulator itself.
- **Apple does not force Apple sign-in on us** if the app uses only its own account system. With any third-party login it must
  also offer one that hides the email and limits the data collected (guideline 4.8 [3]). For a Russian app these two rules
  collide: the usual answer, Sign in with Apple, is the one the law excludes. So no third-party login on iOS at all.
- What we need: an email code, sessions that outlive the hour (O2), sign-out that revokes, deletion with the account. The API
  already verifies every token through JWKS and knows only a subject; it already has an issuer, for development.

## Options

| Option | Fits the need | Cost | Against |
|---|---|---|---|
| **A. Own email code in `apps/api`** | Fully: passwordless, native screens, one database, one deletion path | Email: first 2,000 a month free, then about 80 ₽ per 1,000 at Yandex Cloud Postbox [4] | The security of sign-in is ours to build and to keep |
| B. Yandex Identity Hub | Built for employees of an organisation | 447 ₽ per user a month in the 501–1,000 band: about 450,000 ₽ a month for 1,000 users [5] | The price rules it out |
| C. Own Keycloak | No email code as a sign-in method without a community extension, to be retested on each upgrade [6] | A server from about 3,300 ₽ a month (Selectel [7]) plus its upkeep | A second service and user store to patch, back up and delete from; sign-in in a browser page |
| D. Own Zitadel | Email code exists, documented as a second factor [8]; as the only factor: not confirmed | Free under AGPL, plus a server and its upkeep | As C |
| E. Russian boxed products (Blitz, Trusted.ID) | OIDC; an email code as the only factor: not confirmed | Blitz: on request [9]. Trusted.ID: 150,000–200,000 ₽ per licence in shops | Made for companies; we would still host it |
| F. Yandex ID, VK ID | One more button, not a replacement: not everyone has an account | Not compared | On iOS triggers guideline 4.8, see above. VK ID's documentation was not read |

We found no Russian service that sells consumer sign-in by the month as Auth0 does. The search was not exhaustive.

## Decision
**Option A.** "Managed" was meant to keep passwords and protocol code away from us. There are no passwords here, and with one app
and one API there is no OAuth flow either: a code, a session and a signed token. B–E cost more and add a service that still has to be
run by us, or a price per user that a free MVP cannot carry.

### How it works
- `POST /v1/auth/email/code` sends a code and answers the same for a known and an unknown address.
  `POST /v1/auth/email/session` exchanges address and code for an access and a refresh token; `POST /v1/auth/refresh` and
  `POST /v1/auth/sign-out` complete the set.
- **Code:** 6 digits from a secure random source, valid 10 minutes, one use, 5 attempts, only the newest one works. Stored as an
  HMAC. Sending and checking are limited per address and per IP with the existing `RateLimiter`.
- **Access token:** as today (RS256, checked through JWKS), 15 minutes. The subject is a random id, never the address.
- **Refresh token:** 256 random bits, stored only as a hash, replaced on every use, expires after 90 days without use. A replaced
  token that comes back means theft, and the whole session is revoked (RFC 9700 §4.14 [10]). One exception, for lost answers on a weak
  network: the previous token still works until its successor has been used once.
- **Phone:** one refresh at a time, other requests wait for it. A refusal ends the session; no answer does not.
- **Data:** the address is stored in one table of the `auth` module, not in `User`, and is part of export and deletion.
- **Configuration:** `AUTH_MODE=email`. `oidc` stays, so an outside provider can replace this later without touching other modules;
  `local` stays for development only. Two signing keys can be published at once, for rotation.
- **Email** goes through a `MailProvider` adapter. New dependency: `nodemailer` (plain SMTP, works with any Russian mail service).
  The vendor is chosen with hosting (D4). The email holds the code and no name or health data.

### What is left out
- **Phone number by SMS.** The law names it directly, so it is the fallback if the lawyer rejects the email code: the same design with
  another channel. SMS is paid per message and open to abuse, so not first.
- **A second factor for coaches** (FR-AUTH-006). It stays a requirement and gets its own task; the session table leaves room for it.
- Yandex ID and VK ID, passwords, linking of several sign-in methods: there is one method.

## Risks
- Whoever reads the mailbox enters the account. This holds for every email sign-in; the coach's second factor is the answer to it.
- Email that arrives late or in spam blocks sign-in. SPF, DKIM and DMARC are set up before the beta, delivery time is measured.
- App Review needs an account it can enter. It gets a real mailbox made for it; no fixed code in the product.
- A mistake here opens everyone's health data. The module gets its own security review before release.

## Decisions needed
1. Option A, and with it the changes to CLAUDE.md §3 named in the status, and `nodemailer`.
2. **The owner of the app** must meet the citizenship or control condition above. Only the founder can confirm it.
3. The lawyer confirms: our own email code is "another information system" under part 10; a foreign mailbox as a login is fine; what
   art. 16 asks of us. Added to D2. Blocks release, not development.

## Order of work
Server (codes, sessions, keys, tests for replay, races, limits and enumeration) → phone (screens, refresh) → sign-out and deletion →
security review. O2 is part of this work and needs no ADR of its own.

## Sources (read 2026-12-04)
1. [149-FZ art. 8](https://www.consultant.ru/document/cons_doc_LAW_61798/78b773a28f3ad19eb234697b20ab1d48c09f748a/)
2. [Garant, 2026-06-29](https://www.garant.ru/article/2136195/): fines, 199-FZ, and ROCIT's explanation on foreign mailboxes
3. [App Review Guidelines 4.8](https://developer.apple.com/app-store/review/guidelines/)
4. [Yandex Cloud Postbox prices](https://yandex.cloud/ru/docs/postbox/pricing)
5. [Yandex Identity Hub prices](https://yandex.cloud/ru/docs/organization/pricing)
6. [Keycloak: what is built in](http://www.keycloakpro.com/blogs/keycloak-magic-link-email-otp-passwordless-login) (search extract, not read in full)
7. [Selectel, server with Keycloak](https://selectel.ru/solutions/managed-services/cloud-keycloak/) (search extract)
8. [Zitadel, second factors](https://zitadel.com/docs/guides/integrate/login-ui/mfa)
9. [Blitz prices](https://identityblitz.ru/products/price/), [Trusted.ID in a shop](https://www.softmagazin.ru/kriptopro/29-cryptoarm/) (search extracts)
10. [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html)
