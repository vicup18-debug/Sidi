# Design screens

The Figma page "Sidi & Sons" (file `na4xdaC5ViljcWuYU3Ac1k`) was removed from the file in October 2026. These PNGs are the frames as they were when the build was checked against them, so the spec isn't lost. Replace them if the designer re-shares the page.

| Figma frame                      | Node      | Route in the storefront                               | PNG                                 |
| -------------------------------- | --------- | ----------------------------------------------------- | ----------------------------------- |
| Home                             | 744:18585 | `/` (signed in)                                       | home.png                            |
| Home (signed out)                | 744:19275 | `/` (signed out)                                      | home-signed-out.png                 |
| Home: category menu open         | 744:20009 | hover or focus a sidebar category                     | home-category-menu-open.png         |
| Aisle page (shown with Deals)    | 744:18653 | `/deals`, `/popular`, `/c/[slug]`                     | aisle-page-shown-with-deals.png     |
| Added to cart (confirmation)     | 744:20379 | any "+" or "Add to cart"                              | added-to-cart-confirmation.png      |
| Search: suggestions while typing | 744:20197 | type in the top bar search                            | search-suggestions-while-typing.png |
| Search results                   | 744:20312 | `/search?q=fresh`                                     | search-results.png                  |
| Search: no results               | 744:20351 | `/search?q=gas cylinder 50kg`                         | search-no-results.png               |
| Product page (sidebar collapsed) | 744:19733 | `/p/led-floodlight-50w`                               | product-page-sidebar-collapsed.png  |
| Product page: sold by weight     | 744:20535 | `/p/fresh-beef-cuts`                                  | product-page-sold-by-weight.png     |
| Cart                             | 744:19322 | `/cart`                                               | cart.png                            |
| Empty: cart                      | 744:20459 | `/cart` (empty)                                       | empty-cart.png                      |
| Saved items                      | 744:19879 | `/saved`                                              | saved-items.png                     |
| Empty: saved items               | 744:20485 | `/saved` (empty)                                      | empty-saved-items.png               |
| Checkout 1: Delivery             | 744:18733 | `/checkout`                                           | (checked in the first build)        |
| Checkout 1: Pickup               | 744:20111 | `/checkout`, Pickup                                   | checkout-1-pickup.png               |
| Address: Add new (over Checkout) | 744:18931 | `/checkout`, "Add a new address"                      | address-add-new-over-checkout.png   |
| Address: Edit (over Checkout)    | 744:19053 | `/checkout`, "Edit" on an address; also on `/account` | address-edit-over-checkout.png      |
| Checkout 2: Review and pay       | 744:18823 | `/checkout/review`                                    | (checked in the first build)        |
| Order confirmed                  | 744:19169 | `/order-confirmed?reference=…` after payment          | order-confirmed.png                 |
| Order tracking                   | 744:19200 | `/orders/SS-1042`                                     | order-tracking.png                  |
| Orders: Active tab               | 744:19834 | `/orders`                                             | orders-active-tab.png               |
| Orders: Delivered tab            | 744:20636 | `/orders?tab=delivered`                               | orders-delivered-tab.png            |
| Empty: orders                    | 744:20508 | `/orders` (no orders)                                 | empty-orders.png                    |
| Account                          | 744:19896 | `/account`                                            | account.png                         |
| Sign in or create account        | 744:19423 | "Sign in" in the top bar                              | sign-in-or-create-account.png       |
| Sign in: verify code (phone)     | 744:19486 | sign in with a phone number                           | sign-in-verify-code-phone.png       |
| Sign in: password (email)        | 744:19557 | sign in with an email that has a password             | sign-in-password-email.png          |
| Create account (new number)      | 744:19616 | sign in with a new phone number                       | create-account-new-number.png       |
| Forgot password                  | 744:19676 | "Forgot password?"                                    | forgot-password.png                 |

Not designed, built to match the same components: "Set a new password" (from the reset email, `/reset-password`), "Payment not completed / Waiting for your bank" (`/checkout/callback`), cancel-order and remove-card confirmations, the change-number and change-password dialogs, and the Help, Delivery and pickup, Returns, Stores, Terms, Privacy and Refund policy pages.
