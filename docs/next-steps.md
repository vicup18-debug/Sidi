# Next steps

What this first build covers and what's left, in a sensible order.

## Done

- Design system from the Figma file: tokens, buttons, badges, chips, fields (text, phone +234, select, checkbox), option cards, quantity stepper, product card (regular, on offer, sold by weight, out of stock), skeletons.
- Storefront: Home (greeting, order-on-the-way banner, promo tiles, Buy again, Deals, Popular), aisle pages (Deals, categories, Popular, search) with chips, price and stock filters, sort and infinite scroll, cart panel with promo codes, saved items, all-categories, order tracking.
- Checkout: delivery or pickup, saved addresses, add-address form (with "Use my current location"), distance-based delivery fee, delivery note, review and pay with card/transfer/mobile money, order confirmation.
- API: catalogue, home feed, quotes, coupons (min order, first order, limits, dates), order creation with server-side re-pricing and stock checks, active order and tracking.
- Payments with Paystack: checkout page per payment method, return page (paid, waiting for bank, try again), signed webhook, server-side verify, stock and coupon use taken once on payment, "Pay now" on unpaid orders. Tested against a fake Paystack (`apps/api/test/`).
- All 30 shopper screens from the design (list in `docs/design/README.md`): signed-out Home, category fly-out, search suggestions, search results with category counts and a Brand filter, no results, product pages (options, gallery, specifications, delivery and returns), added-to-cart pop-up, cart page, pickup branch chooser, edit/delete address, order confirmed, orders tabs, order tracking (step times, rider, reorder, help, cancel with refund), account (details, change number with a code, password, addresses, saved cards, notification switches), the five sign-in dialogs and every empty state.
- Sign-in: phone + SMS code, email + password, Google, password reset, 30-day sessions; guest orders join the account once the shopper signs in with that number. Saved items move into the account on sign-in.
- Messages: order updates queued and sent by SMS, WhatsApp and email (Termii, Resend), respecting each shopper's switches; written to the API log until keys are set.
- Unpaid orders cancel themselves after 2 hours. Staff can move orders along through the API (role permissions enforced).
- Help, delivery and pickup, returns, stores and (placeholder) Terms, Privacy and Refund policy pages for the footer links.
- Seeded with the design's catalogue, branches and demo shopper. Pricing unit tests and 136 API checks (sign-in, account, orders, payments against a fake Paystack); CI.

## Next, in order

1. **Before launch:** Sidi and Sons' own Paystack account (live keys only on the server) and webhook URL; Pay with Transfer enabled by Paystack; Termii sender ID approved and keys set; Resend domain verified; Google OAuth client; `AUTH_SECRET` and `COOKIE_DOMAIN`; Google's official "G" mark on the sign-in button.
2. **Admin dashboard** (`apps/admin`): a first version (orders, stock, catalogue, promotions) is in, built without designs. Still to do: staff sign-in instead of the shared `ADMIN_API_KEY` (the browser can't send that key, so the order page's status button only works while the key is unset in development), price and coupon editing screens, and matching it to designs once drawn. The admin sidebar and top bar components are in the Figma design system, but no admin screens were drawn. Catalogue and prices, stock per branch, order queue (packed → dispatched), rider assignment, promotions, refunds for flagged double payments. The API already enforces `role_permissions` on the staff order endpoint.
3. **Real data from the client:** catalogue and photos (to S3-compatible storage), branch names, addresses, coordinates and hours, footer contacts, return window, Terms/Privacy/Refund policy text, delivery-fee rule, official logo artwork.
4. **Mobile designs:** every frame is desktop (1440px). The build is responsive, but phone layouts haven't been designed.
5. **Geocoding** for typed addresses (area centres are an approximation), delivery time slots, Meilisearch for search once the catalogue is large.
6. **Deploy:** Dockerfiles for web and API, staging environment, Sentry.

## Open questions for the client

- Payment gateway: building on Paystack (Toyin's account for testing). Is Sidi and Sons' own Paystack account ready, and can shoppers be asked for an email (Paystack sends receipts to it)?
- "Mobile money" on the design: Paystack only offers it in Ghana and Kenya. For Nigeria, replace it with USSD or "Pay with bank"? Until then that option shows every channel the account has.
- Delivery fee rule (placeholder: ₦600 + ₦150/km, rounded to ₦100) and maximum distance (placeholder: 25km).
- Should SIDI10 really be first-order only, as the cart copy says?
- In-house riders or a third-party logistics partner?
- The sign-in design includes email + password and Google as well as phone codes. All three are built; does the client want all three?
- The Figma page "Sidi & Sons" was removed from the file in October 2026. Where is the current version?
