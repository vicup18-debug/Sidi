# Sidi and Sons Supermarket

Online grocery platform for Sidi and Sons: a shopper storefront, a backend API and a shared design system, built from the Figma file (Soma concept > Sidi & Sons). Built by Soma Concepts Global Digital Solutions Limited.

| Package           | What it is                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| `apps/web`        | Shopper storefront, Next.js 15 (App Router). Home, aisles, search, saved items, checkout, tracking. |
| `apps/api`        | REST API, NestJS 11 + Drizzle ORM + PostgreSQL. Catalogue, pricing, coupons, orders, `/api/v1`.     |
| `packages/ui`     | Design system: tokens and React components from the Figma file (buttons, fields, product card, …).  |
| `packages/shared` | Types and money/pricing/delivery logic used by both the storefront and the API, with unit tests.    |

## Run it locally

Needs Node 20+, pnpm 10 and PostgreSQL 16 (or Docker).

```bash
pnpm install
pnpm db:up                                   # Postgres in Docker (skip if you run Postgres yourself)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm --filter @sidi/shared build
pnpm db:migrate && pnpm db:seed              # schema + the catalogue from the design
pnpm dev                                     # web on :3000, API on :4000
```

Open http://localhost:3000. The seed creates the design's demo shopper, Ada Okafor (0803 123 4567), with two saved addresses, a delivered order (feeds "Buy again") and order SS-1042 on its way.

## Payments (Paystack)

Orders are paid through Paystack. Put a **test** secret key in `apps/api/.env`:

```bash
PAYSTACK_SECRET_KEY="sk_test_…"
WEB_URL="http://localhost:3000"
```

Without a key, orders are saved as awaiting payment and checkout skips the payment page. Pay with Paystack's [test cards](https://paystack.com/docs/payments/test-payments/).

- Flow: `POST /orders` saves the order, opens a Paystack checkout and returns `paymentUrl`. Paystack sends the shopper back to `/checkout/callback`, which asks the API to verify the payment.
- Webhook: on a deployed API, set `https://<api>/api/v1/payments/paystack/webhook` on the Paystack dashboard (Settings > API Keys & Webhooks). It can't reach `localhost`; the callback check covers local testing.
- On confirmation (webhook or verify, whichever comes first, exactly once): payment `successful`, order `paid`, stock taken from the branch, coupon use counted, `payment_confirmed` notification queued. Wrong amounts and payments for orders that are no longer awaiting payment go to `audit_logs` for staff.
- No internet or no keys? `pnpm --filter @sidi/api paystack:fake` runs a fake Paystack on :4010; start the API with `PAYSTACK_SECRET_KEY=sk_test_fake PAYSTACK_BASE_URL=http://localhost:4010`.

## Checks

```bash
pnpm build && pnpm typecheck     # everything compiles
pnpm test                        # shared pricing tests (figures from the Figma checkout)
pnpm test:e2e                    # API and payment tests; needs the seeded API running against the fake Paystack (see CI)
pnpm format:check
```

CI (`.github/workflows/ci.yml`) runs all of these on every push and pull request.

## Where things are

- Design tokens: `packages/ui/src/tokens.css`. Names match the Figma variables (`bg/brand` → `--color-bg-brand`).
- Pricing rules (totals, coupons, delivery fee): `packages/shared/src/pricing.ts` and `delivery.ts`.
- Database schema: `apps/api/src/db/schema.ts`; migrations in `apps/api/drizzle/`. Changes from the agreed schema: `docs/schema-changes.md`.
- What's not done yet: `docs/next-steps.md`.
