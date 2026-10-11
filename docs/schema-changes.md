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

## Changed

- `users.email` and `users.password_hash` are optional: shoppers sign up with a phone number and an SMS code (the design's phone field: "We text your login code and delivery updates here").
- `users.role` is a Postgres enum with the seven operational roles plus `customer`; staff branches live in `user_branch_assignments`, permissions in `role_permissions` (as agreed in the roles spec).
- Status columns (order, payment, delivery, fulfilment, discount type) are Postgres enums rather than free `VARCHAR`, so invalid states can't be stored.

## ORM

The TRD suggested Prisma or TypeORM. We use **Drizzle ORM**: TypeScript schema, plain SQL migrations, and no engine binaries to download (Prisma's engine download is blocked in some build environments, and Drizzle keeps Docker images and CI simpler).
