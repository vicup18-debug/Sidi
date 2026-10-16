# Working in this repo

Guide for developers and coding agents (Claude, Antigravity) on the Sidi and Sons platform. Read `README.md` for setup.

## Ground rules

- **The Figma file is the spec.** File key `na4xdaC5ViljcWuYU3Ac1k`, page "Sidi & Sons" (node `743:2946`). In October 2026 that page disappeared from the file; until the designer restores or re-shares it, `docs/design/` holds a PNG of every screen and `docs/design/README.md` lists them with their routes. Match spacing, type and colour exactly; component descriptions in Figma are usage rules (e.g. one solid primary button per screen, red only for offers, never red buttons for destructive actions).
- **All 30 shopper screens are built** (see `docs/design/README.md`). Before changing one, compare against its frame; there are no admin or mobile frames yet. `apps/admin` (port 3001) is a first, undesigned admin app.
- **Use tokens, never raw values.** Colours, spacing, radius, shadow and type come from `packages/ui/src/tokens.css`. If the design needs a value that has no token, add the token first.
- **Build UI from `@sidi/ui` components.** Add new reusable pieces there (with a CSS Module), not inside an app.
- **Money is integer kobo** everywhere outside the database (`₦1 = 100`). Format with `formatNaira`. Never do float maths on naira.
- **Payments are confirmed only by the server**, from a signed Paystack webhook or a server-side verify call (`PaymentsService.confirm`, idempotent). Never mark an order paid from the browser's redirect alone.
- **The server prices every order.** Totals come from `computeTotals` in `@sidi/shared`; the API re-prices on `POST /orders` and never trusts browser figures.
- **Schema changes** go in `apps/api/src/db/schema.ts`, then `pnpm db:generate` to write a migration. Never edit an applied migration. Mark design-driven columns with a `DESIGN:` comment and log them in `docs/schema-changes.md`.
- Styling is CSS Modules + tokens. Don't add Tailwind or another UI library.
- Keep links to dynamic pages `prefetch={false}` in long lists (sidebar, footer). Prefetching them costs server renders and shoppers' data.

## Temporary shortcuts (remove before launch)

- `AUTH_EXPOSE_CODES=true` (development only, ignored in production): SMS sign-in codes come back in the API response and show under the code boxes. Without Termii/Resend keys, SMS, WhatsApp and email are written to the API log.
- "Continue with Google" says it isn't set up until `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` are set; its "G" is the design's placeholder circle until Google's official mark is added.
- Paystack runs on test keys. Without `PAYSTACK_SECRET_KEY` orders are saved as `pending_payment` with no payment step. Guests get a placeholder email (`PAYSTACK_EMAIL_DOMAIN`) because Paystack requires one.
- Staff move orders along with `POST /staff/orders/:orderNumber/status` (role permissions enforced) or the admin app. Every status change goes through `OrdersService.applyStatus`; never write `orders.status` directly.
- The admin API checks a shared `ADMIN_API_KEY` (`x-admin-key`): open in development when unset, locked in production when unset. Replace with staff sign-in.
- Placeholders marked in code and shown in brackets: branch names and addresses, footer contacts, `[Return window]`, the Terms/Privacy/Refund policy text, and the delivery-fee rule.

## Commands

`pnpm dev`, `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm format`, `pnpm db:generate | db:migrate | db:seed`.
