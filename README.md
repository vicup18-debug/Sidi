# Sidi & Sons storefront

React, TypeScript, Tailwind CSS and shadcn-based storefront for the Sidi & Sons e-commerce API.

## Local development

Run the Go backend first from `../E-commerce/backend`:

```bash
set -a; source .env; set +a
make migrate-up
make run
```

Then run the frontend:

```bash
npm install
npm run dev
```

Vite proxies `/api` to `http://localhost:8080`, so authentication cookies and CSRF protection work without local CORS configuration. To use a different backend, copy `.env.example` to `.env.local` and set `VITE_API_URL` to its origin, without `/api/v1`.

## Authentication

The frontend integrates register, login, current-session, logout and logout-all endpoints. Requests include credentials, and authenticated mutations automatically copy the readable `csrf_token` cookie to the `X-CSRF-Token` header.

## Catalog

Categories, product listings, category filters, search results, product details, and related-product recommendations are loaded from the public catalog API. The homepage requests 10 featured products. `/catalog` applies search and category filters on the server and loads products in pages of 20. Product detail URLs use backend slugs, for example `/product/nova-x1-smartphone`.

## Cart

Signed-in carts are managed by the backend. Guest carts store only product IDs and quantities in `localStorage`, resolve current product data and prices through the API, and merge into the server cart after successful authentication. Cart badges, product controls, the cart page, and checkout summaries all use the shared cart state.

## Checks

```bash
npm run lint
npm run build
```
