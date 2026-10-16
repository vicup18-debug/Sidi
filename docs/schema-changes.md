# Schema changes from the agreed draft

The database follows the Backend Schema draft v1 (Sept 2026) and the later Roles and Permissions spec. These are the differences, all needed by the Figma design or the build.

## Added

| Table              | Column / object                                  | Why                                                                 |
| ------------------ | ------------------------------------------------ | ------------------------------------------------------------------- |
| `product_variants` | `compare_at_price`                               | Struck-through "was" price and the -10% badge on offer cards        |
| `product_variants` | `is_default`                                     | Which variant a card's quick "+" adds                               |
| `products`         | `sold_by_weight`                                 | "Approx. 1kg, priced by weight" and the refund-the-difference notes |
| `products`         | `popularity`                                     | Ordering for "Popular this week"                                    |
| `categories`       | `image_url`, `sort_order`                        | Round sidebar thumbnails and their order                            |
| `addresses`        | `name`, `full_name`, `phone`, `area`, `landmark` | Fields on the "Add a new address" form                              |
| `orders`           | `payment_method`, `note`, `delivery_distance_km` | Review and pay step, delivery note, "Delivery (4.2km)"              |
| `promotions`       | `first_order_only`                               | SIDI10 is "10% off your first order"                                |
| `saved_items`      | new table                                        | "Saved items" in the sidebar                                        |
| `order_number_seq` | sequence                                         | Race-free order numbers: SS-1001, SS-1002, …                        |

### Added for the full set of screens (migrations 0001 to 0003)

| Table / column                                                                        | Change     | Why (screen)                                                                                         |
| ------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------- |
| `sessions`                                                                            | new table  | Sign-in sessions (hashed token in an HttpOnly cookie, 30 days, revocable)                            |
| `verification_codes` + `code_purpose` enum                                            | new        | 6-digit SMS codes: "Enter your code", create account, change number on Account                       |
| `password_reset_tokens`                                                               | new table  | "Forgot password" email link, one hour, single use                                                   |
| `users.google_subject`                                                                | column     | "Continue with Google"                                                                               |
| `users.phone_verified_at`                                                             | column     | "Verified" under the phone number on Account                                                         |
| `users.notify_sms`, `notify_whatsapp`, `notify_email`, `marketing_opt_in`             | columns    | Account → Notifications switches; "Send me deals" on Create account                                  |
| `saved_cards`                                                                         | new table  | Account → Saved cards (Paystack authorisation, brand, last 4, expiry; never the card number)         |
| `payments.channel`, `card_brand`, `card_last4`, `refunded_at`                         | columns    | "Paid ₦19,452 by Visa ending 4417", refunds on cancel                                                |
| `order_status` + `ready_for_pickup`                                                   | enum value | Pickup tracker step "Ready for pickup"                                                               |
| `order_status_events`                                                                 | new table  | Times on each tracker step ("10:10am")                                                               |
| `order_items.position`                                                                | column     | Items listed in the order they were added                                                            |
| `addresses.archived_at`                                                               | column     | Deleting an address keeps past orders' addresses intact                                              |
| `branches.area`, `opens_at`, `closes_at`, `offers_pickup`, `offers_delivery`          | columns    | "Choose a branch": "Open until 8pm", pickup branches                                                 |
| `categories.short_name`, `show_on_home`                                               | columns    | "Shop by category" tiles on the signed-out Home                                                      |
| `categories.menu_promo_*`                                                             | columns    | The promo strip in the category fly-out ("Mugs and tableware from ₦3,500")                           |
| `products.option_label`, `product_variants.option_value`, `product_variants.position` | columns    | Product page chips: "Light colour: Warm white / Cool white", "Pack size (approx.): 500g / 1kg / 2kg" |
| `products.key_features`, `box_label`, `box_contents`, `is_perishable`                 | columns    | Product page Specifications and the Returns line                                                     |
| `product_images`                                                                      | new table  | Product page gallery and thumbnails                                                                  |
| `products.deal_rank`                                                                  | column     | Order of "Deals this week" on Home                                                                   |
| `popular_searches`                                                                    | new table  | "Popular searches" on Search: no results                                                             |
| `search_logs`                                                                         | new table  | What shoppers search for (and find nothing for), for stocking decisions                              |
| `notifications.attempts`, `last_error`                                                | columns    | Retrying SMS/WhatsApp/email sends                                                                    |

## Changed

- `users.email` and `users.password_hash` are optional: shoppers sign up with a phone number and an SMS code (the design's phone field: "We text your login code and delivery updates here").
- `users.role` is a Postgres enum with the seven operational roles plus `customer`; staff branches live in `user_branch_assignments`, permissions in `role_permissions` (as agreed in the roles spec).
- Status columns (order, payment, delivery, fulfilment, discount type) are Postgres enums rather than free `VARCHAR`, so invalid states can't be stored.

## ORM

The TRD suggested Prisma or TypeORM. We use **Drizzle ORM**: TypeScript schema, plain SQL migrations, and no engine binaries to download (Prisma's engine download is blocked in some build environments, and Drizzle keeps Docker images and CI simpler).
