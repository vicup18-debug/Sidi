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

## Checks

```bash
pnpm build && pnpm typecheck     # everything compiles
pnpm test                        # shared pricing tests (figures from the Figma checkout)
pnpm test:e2e                    # API smoke test; needs the API running on a seeded database
pnpm format:check
```

CI (`.github/workflows/ci.yml`) runs all of these on every push and pull request.

## Where things are

- Design tokens: `packages/ui/src/tokens.css`. Names match the Figma variables (`bg/brand` → `--color-bg-brand`).
- Pricing rules (totals, coupons, delivery fee): `packages/shared/src/pricing.ts` and `delivery.ts`.
- Database schema: `apps/api/src/db/schema.ts`; migrations in `apps/api/drizzle/`. Changes from the agreed schema: `docs/schema-changes.md`.
- What's not done yet: `docs/next-steps.md`.
