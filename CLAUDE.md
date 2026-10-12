# Working in this repo

Guide for developers and coding agents (Claude, Antigravity) on the Sidi and Sons platform. Read `README.md` for setup.

## Ground rules

- **The Figma file is the spec.** File key `na4xdaC5ViljcWuYU3Ac1k`, page "Sidi & Sons" (node `743:2946`). Screens: Home `744:18585`, Aisle `744:18653`, Checkout 1 `744:18733`, Checkout 2 `744:18823`, Add address `744:19022`. Match spacing, type and colour exactly; component descriptions in Figma are usage rules (e.g. one solid primary button per screen, red only for offers, never red buttons for destructive actions).
- **Use tokens, never raw values.** Colours, spacing, radius, shadow and type come from `packages/ui/src/tokens.css`. If the design needs a value that has no token, add the token first.
- **Build UI from `@sidi/ui` components.** Add new reusable pieces there (with a CSS Module), not inside an app.
- **Money is integer kobo** everywhere outside the database (`₦1 = 100`). Format with `formatNaira`. Never do float maths on naira.
- **Payments are confirmed only by the server**, from a signed Paystack webhook or a server-side verify call (`PaymentsService.confirm`, idempotent). Never mark an order paid from the browser's redirect alone.
- **The server prices every order.** Totals come from `computeTotals` in `@sidi/shared`; the API re-prices on `POST /orders` and never trusts browser figures.
- **Schema changes** go in `apps/api/src/db/schema.ts`, then `pnpm db:generate` to write a migration. Never edit an applied migration. Mark design-driven columns with a `DESIGN:` comment and log them in `docs/schema-changes.md`.
- Styling is CSS Modules + tokens. Don't add Tailwind or another UI library.
- Keep links to dynamic pages `prefetch={false}` in long lists (sidebar, footer). Prefetching them costs server renders and shoppers' data.

## Temporary shortcuts (remove before launch)

- `x-shopper-phone` header / `NEXT_PUBLIC_DEMO_SHOPPER_PHONE`: stands in for login until SMS sign-in exists. Read-only use only.
- Paystack runs on test keys. Without `PAYSTACK_SECRET_KEY` orders are saved as `pending_payment` with no payment step. Guests get a placeholder email (`PAYSTACK_EMAIL_DOMAIN`) because Paystack requires one.
- Saved items live in browser storage; the `saved_items` table is ready for when shoppers can sign in.
- Branch addresses, footer contacts and the delivery-fee rule are placeholders (marked in code).

## Commands

`pnpm dev`, `pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm format`, `pnpm db:generate | db:migrate | db:seed`.
