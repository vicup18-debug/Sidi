# Next steps

What this first build covers and what's left, in a sensible order.

## Done

- Design system from the Figma file: tokens, buttons, badges, chips, fields (text, phone +234, select, checkbox), option cards, quantity stepper, product card (regular, on offer, sold by weight, out of stock), skeletons.
- Storefront: Home (greeting, order-on-the-way banner, promo tiles, Buy again, Deals, Popular), aisle pages (Deals, categories, Popular, search) with chips, price and stock filters, sort and infinite scroll, cart panel with promo codes, saved items, all-categories, order tracking.
- Checkout: delivery or pickup, saved addresses, add-address form (with "Use my current location"), distance-based delivery fee, delivery note, review and pay with card/transfer/mobile money, order confirmation.
- API: catalogue, home feed, quotes, coupons (min order, first order, limits, dates), order creation with server-side re-pricing and stock checks, active order and tracking.
- Payments with Paystack: checkout page per payment method, return page (paid, waiting for bank, try again), signed webhook, server-side verify, stock and coupon use taken once on payment, "Pay now" on unpaid orders. Tested against a fake Paystack (`apps/api/test/`).
- Seeded with the design's catalogue and demo shopper. Pricing unit tests and an API smoke test; CI.

## Next, in order

1. **Payments, before launch:** switch to Sidi and Sons' own Paystack account (live keys only on the server), set the webhook URL on the dashboard, ask Paystack to enable Pay with Transfer, and cancel orders left unpaid (e.g. after 2 hours). Refunds for flagged double payments are manual until the admin dashboard exists.
2. **SMS sign-in (Termii).** Phone + one-time code, JWT session. Then remove `x-shopper-phone` / `NEXT_PUBLIC_DEMO_SHOPPER_PHONE`, move saved items to the `saved_items` table, and add order history to `/orders`.
3. **Notifications.** Send the queued `notifications` rows (order placed, paid, dispatched, delivered) by SMS/WhatsApp.
4. **Admin dashboard** (`apps/admin`), with the admin sidebar and top bar already in the Figma design system: catalogue and prices, stock per branch, order queue (packed → dispatched), rider assignment, promotions. Enforce `role_permissions` in the API.
5. **Real data from the client:** catalogue and photos (to S3-compatible storage), branch addresses and coordinates, store hours, footer contacts, delivery-fee rule, official logo artwork.
6. **Geocoding** for typed addresses (area centres are an approximation), delivery time slots, product detail page, Meilisearch for search.
7. **Deploy:** Dockerfiles for web and API, staging environment, Sentry.

## Open questions for the client

- Payment gateway: building on Paystack (Toyin's account for testing). Is Sidi and Sons' own Paystack account ready, and can shoppers be asked for an email (Paystack sends receipts to it)?
- "Mobile money" on the design: Paystack only offers it in Ghana and Kenya. For Nigeria, replace it with USSD or "Pay with bank"? Until then that option shows every channel the account has.
- Delivery fee rule (placeholder: ₦600 + ₦150/km, rounded to ₦100) and maximum distance (placeholder: 25km).
- Should SIDI10 really be first-order only, as the cart copy says?
- In-house riders or a third-party logistics partner?
