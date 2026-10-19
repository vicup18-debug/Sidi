/**
 * Sidi and Sons — PostgreSQL schema (Drizzle ORM).
 *
 * Follows docs/Backend-Schema (Draft v1, Sept 2026) including the later
 * user_branch_assignments and role_permissions additions. Columns added for the
 * Figma design are marked "DESIGN:" and listed in docs/schema-changes.md.
 * Table and column names match the SQL DDL exactly (snake_case).
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
/** Money is NUMERIC(12,2) naira in the database; the API converts to integer kobo at the edge. */
const money = (name: string) => numeric(name, { precision: 12, scale: 2 });
const coordinate = (name: string) => numeric(name, { precision: 9, scale: 6 });

// ========== USERS, ROLES & AUTH ==========

export const roleEnum = pgEnum("role", [
  "customer",
  "super_admin", // E-Commerce Operations Manager
  "catalog_admin",
  "support_admin",
  "store_admin", // Branch Manager
  "fulfillment_staff", // Picker/Packer
  "dispatch_admin",
  "rider",
]);
export type Role = (typeof roleEnum.enumValues)[number];

export const users = pgTable("users", {
  id: id(),
  fullName: varchar("full_name", { length: 150 }).notNull(),
  email: varchar("email", { length: 150 }).unique(), // DESIGN: optional, shoppers sign up by phone (+234)
  phone: varchar("phone", { length: 20 }).unique(),
  passwordHash: varchar("password_hash", { length: 255 }), // DESIGN: optional, shopper login is by SMS code
  role: roleEnum("role").notNull().default("customer"),
  isActive: boolean("is_active").notNull().default(true),
  googleSubject: varchar("google_subject", { length: 64 }).unique(), // DESIGN: "Continue with Google"
  phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }), // DESIGN: "Verified" under the phone
  notifySms: boolean("notify_sms").notNull().default(true), // DESIGN: Account > Notifications
  notifyWhatsapp: boolean("notify_whatsapp").notNull().default(true),
  notifyEmail: boolean("notify_email").notNull().default(true),
  marketingOptIn: boolean("marketing_opt_in").notNull().default(false), // DESIGN: "Send me deals by SMS and WhatsApp"
  lastActiveAt: timestamp("last_active_at", { withTimezone: true }), // DESIGN: admin Staff "Last active"
  notificationsReadAt: timestamp("notifications_read_at", { withTimezone: true }), // DESIGN: admin "Mark all as read"
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ========== SIGN-IN ==========

/** DESIGN: shoppers, staff (admin app) and riders sign in separately, each with its own cookie. */
export const sessionKindEnum = pgEnum("session_kind", ["shop", "staff", "rider"]);
export type SessionKind = (typeof sessionKindEnum.enumValues)[number];

/** Signed-in browsers. Only a SHA-256 of the cookie token is stored. */
export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    kind: sessionKindEnum("kind").notNull().default("shop"),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    userAgent: varchar("user_agent", { length: 255 }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

export const codePurposeEnum = pgEnum("code_purpose", ["sign_in", "sign_up", "change_phone", "rider_sign_in"]);

/** One-time SMS codes ("Enter your code"). Only an HMAC of the code is stored. */
export const verificationCodes = pgTable(
  "verification_codes",
  {
    id: id(),
    phone: varchar("phone", { length: 20 }).notNull(),
    purpose: codePurposeEnum("purpose").notNull(),
    codeHash: varchar("code_hash", { length: 64 }).notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }), // change_phone: who asked
    payload: jsonb("payload"), // sign_up: name, email, deals opt-in until the code is confirmed
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("verification_codes_phone_idx").on(t.phone, t.createdAt)],
);

/** "Send reset link" (Forgot password). Only a SHA-256 of the emailed token is stored. */
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/** Paystack card authorisations for Account > Saved cards. The card number never reaches us. */
export const savedCards = pgTable(
  "saved_cards",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    authorizationCode: varchar("authorization_code", { length: 100 }).notNull(),
    signature: varchar("signature", { length: 100 }).notNull(), // Paystack's per-card fingerprint
    brand: varchar("brand", { length: 30 }).notNull(), // visa, mastercard, verve
    last4: varchar("last4", { length: 4 }).notNull(),
    expMonth: varchar("exp_month", { length: 2 }).notNull(),
    expYear: varchar("exp_year", { length: 4 }).notNull(),
    bank: varchar("bank", { length: 100 }),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [unique("saved_cards_user_signature_key").on(t.userId, t.signature)],
);

/** DESIGN: "Invite staff". They get an email link to set a password. Only a SHA-256 of the token is stored. */
export const staffInvites = pgTable("staff_invites", {
  id: id(),
  fullName: varchar("full_name", { length: 150 }).notNull(),
  email: varchar("email", { length: 150 }).notNull(),
  role: roleEnum("role").notNull(),
  branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/** Which branches a staff member works in. Replaces a single users.branch_id. */
export const userBranchAssignments = pgTable(
  "user_branch_assignments",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.branchId] })],
);

/** Data-driven permission checks, so roles can change without code changes. */
export const rolePermissions = pgTable(
  "role_permissions",
  {
    role: roleEnum("role").notNull(),
    permission: varchar("permission", { length: 80 }).notNull(), // e.g. "orders.update_status"
  },
  (t) => [primaryKey({ columns: [t.role, t.permission] })],
);

export const addresses = pgTable(
  "addresses",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    label: varchar("label", { length: 50 }), // "Home", "Work", "Other"
    name: varchar("name", { length: 80 }), // DESIGN: "Name this address", e.g. "Mum's place"
    fullName: varchar("full_name", { length: 150 }).notNull(), // DESIGN: recipient name
    phone: varchar("phone", { length: 20 }).notNull(), // DESIGN: recipient phone
    line1: varchar("line1", { length: 255 }).notNull(),
    line2: varchar("line2", { length: 255 }),
    area: varchar("area", { length: 100 }), // DESIGN: Area select (Wuse 2, Garki…)
    city: varchar("city", { length: 100 }).notNull(),
    state: varchar("state", { length: 100 }).notNull(),
    landmark: varchar("landmark", { length: 255 }), // DESIGN: "Nearest landmark (optional)"
    latitude: coordinate("latitude"),
    longitude: coordinate("longitude"),
    isDefault: boolean("is_default").notNull().default(false),
    archivedAt: timestamp("archived_at", { withTimezone: true }), // DESIGN: "Delete" keeps past orders' address
    createdAt: createdAt(),
  },
  (t) => [index("addresses_user_id_idx").on(t.userId)],
);

// ========== BRANCHES ==========

export const branches = pgTable("branches", {
  id: id(),
  name: varchar("name", { length: 150 }).notNull(), // DESIGN: what staff call it in the admin ("Malali")
  publicName: varchar("public_name", { length: 150 }), // DESIGN: shoppers' label ("[Branch name], Malali, Kaduna")
  address: varchar("address", { length: 255 }).notNull(),
  area: varchar("area", { length: 100 }), // DESIGN: "[Branch name], Wuse 2, Abuja"
  city: varchar("city", { length: 100 }).notNull(),
  opensAt: varchar("opens_at", { length: 5 }).notNull().default("08:00"), // DESIGN: "Open until 8pm", HH:MM Lagos time
  closesAt: varchar("closes_at", { length: 5 }).notNull().default("20:00"),
  offersPickup: boolean("offers_pickup").notNull().default(true), // DESIGN: Checkout 1: Pickup branch list
  offersDelivery: boolean("offers_delivery").notNull().default(false), // the store deliveries leave from
  latitude: coordinate("latitude"),
  longitude: coordinate("longitude"),
  phone: varchar("phone", { length: 20 }), // DESIGN: rider "Call the branch" / "Call your branch"
  isOnline: boolean("is_online").notNull().default(true), // DESIGN: Settings > Branches "Online" (takes orders)
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
});

/**
 * DESIGN: admin Settings (delivery fee, area, hours, payments, refunds, alerts, customer messages).
 * One row per settings group; the value's shape is StoreSettings in @sidi/shared.
 */
export const settings = pgTable("settings", {
  key: varchar("key", { length: 60 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});

// ========== CATALOG ==========

export const categories = pgTable("categories", {
  id: id(),
  name: varchar("name", { length: 100 }).notNull(),
  parentId: uuid("parent_id").references((): AnyPgColumn => categories.id, { onDelete: "set null" }),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  imageUrl: varchar("image_url", { length: 500 }), // DESIGN: round thumbnail in the sidebar
  sortOrder: integer("sort_order").notNull().default(0), // DESIGN: sidebar order
  isActive: boolean("is_active").notNull().default(true),
  shortName: varchar("short_name", { length: 40 }), // DESIGN: "Shop by category" tile label ("Snacks")
  showOnHome: boolean("show_on_home").notNull().default(false), // DESIGN: in the "Shop by category" row
  // DESIGN: the strip at the bottom of the category menu ("Mugs and tableware from ₦3,500")
  menuPromoTitle: varchar("menu_promo_title", { length: 120 }),
  menuPromoSubtitle: varchar("menu_promo_subtitle", { length: 120 }),
  menuPromoImageUrl: varchar("menu_promo_image_url", { length: 500 }),
  menuPromoHref: varchar("menu_promo_href", { length: 255 }),
});

export const products = pgTable(
  "products",
  {
    id: id(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id),
    name: varchar("name", { length: 200 }).notNull(),
    slug: varchar("slug", { length: 220 }).notNull().unique(),
    description: text("description"),
    brand: varchar("brand", { length: 100 }),
    basePrice: money("base_price").notNull(),
    imageUrl: varchar("image_url", { length: 500 }),
    soldByWeight: boolean("sold_by_weight").notNull().default(false), // DESIGN: priced at packing
    popularity: integer("popularity").notNull().default(0), // DESIGN: "Popular this week" ordering
    optionLabel: varchar("option_label", { length: 60 }), // DESIGN: product page "Light colour", "Pack size (approx.)"
    keyFeatures: jsonb("key_features").$type<string[]>(), // DESIGN: Specifications > Key features
    boxLabel: varchar("box_label", { length: 60 }), // DESIGN: "What is in the box" / "In the pack"
    boxContents: jsonb("box_contents").$type<string[]>(),
    isPerishable: boolean("is_perishable").notNull().default(false), // DESIGN: which returns note to show
    dealRank: integer("deal_rank"), // DESIGN: order in Home's "Deals this week" row; null = not featured there
    popularRank: integer("popular_rank"), // DESIGN: Edit product "Feature on Home: Popular this week"
    allowPayOnDelivery: boolean("allow_pay_on_delivery").notNull().default(false), // DESIGN: Selling options
    returnWindowHours: integer("return_window_hours"), // DESIGN: "Returns: 7 days" (168) / "24 hours"; null = no returns
    syncedName: varchar("synced_name", { length: 200 }), // DESIGN: name as it comes from the stock system
    shelfLocation: varchar("shelf_location", { length: 60 }), // DESIGN: picking list "Aisle 2", "Pharmacy shelf"
    lastEditedBy: uuid("last_edited_by").references((): AnyPgColumn => users.id, { onDelete: "set null" }),
    archivedAt: timestamp("archived_at", { withTimezone: true }), // DESIGN: "Delete product" (kept for past orders)
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("products_category_id_idx").on(t.categoryId)],
);

/** DESIGN: the product page gallery (main photo plus thumbnails). products.image_url stays the card photo. */
export const productImages = pgTable(
  "product_images",
  {
    id: id(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: varchar("url", { length: 500 }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("product_images_product_id_idx").on(t.productId)],
);

/** Sellable units of a product (e.g. "1kg bag", "500ml bottle"). */
export const productVariants = pgTable(
  "product_variants",
  {
    id: id(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    variantName: varchar("variant_name", { length: 100 }).notNull(), // shown under the name: "Pack of 4"
    optionValue: varchar("option_value", { length: 60 }), // DESIGN: product page chip, "Cool white", "1kg"
    sku: varchar("sku", { length: 60 }).notNull().unique(),
    price: money("price").notNull(),
    compareAtPrice: money("compare_at_price"), // DESIGN: struck-through "was" price on offers
    isDefault: boolean("is_default").notNull().default(false), // DESIGN: the variant a card's quick-add uses
    position: integer("position").notNull().default(0), // DESIGN: order of the option chips ("500g", "1kg", "2kg")
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [index("product_variants_product_id_idx").on(t.productId)],
);

export const savedItems = pgTable(
  "saved_items",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.productId] })],
);

// ========== INVENTORY ==========

export const inventory = pgTable(
  "inventory",
  {
    id: id(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    productVariantId: uuid("product_variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "cascade" }),
    quantityAvailable: integer("quantity_available").notNull().default(0),
    lowStockThreshold: integer("low_stock_threshold").notNull().default(5),
    updatedAt: updatedAt(),
  },
  (t) => [unique("inventory_branch_variant_key").on(t.branchId, t.productVariantId)],
);

// ========== CART ==========

export const carts = pgTable("carts", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  branchId: uuid("branch_id").references(() => branches.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const cartItems = pgTable(
  "cart_items",
  {
    id: id(),
    cartId: uuid("cart_id")
      .notNull()
      .references(() => carts.id, { onDelete: "cascade" }),
    productVariantId: uuid("product_variant_id")
      .notNull()
      .references(() => productVariants.id),
    quantity: integer("quantity").notNull(),
    unitPrice: money("unit_price").notNull(), // snapshot at add-time
  },
  (t) => [unique("cart_items_cart_variant_key").on(t.cartId, t.productVariantId)],
);

// ========== PROMOTIONS ==========

export const discountTypeEnum = pgEnum("discount_type", ["percentage", "fixed_amount", "free_delivery"]);

export const promotions = pgTable("promotions", {
  id: id(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  description: varchar("description", { length: 255 }),
  discountType: discountTypeEnum("discount_type").notNull(),
  discountValue: money("discount_value").notNull(),
  minOrderValue: money("min_order_value").notNull().default("0"),
  maxUses: integer("max_uses"),
  timesUsed: integer("times_used").notNull().default(0),
  firstOrderOnly: boolean("first_order_only").notNull().default(false), // DESIGN: "10% off your first order"
  // DESIGN: Create promotion. "subtotal" | "delivery_fee" | "categories" (categoryIds).
  appliesTo: varchar("applies_to", { length: 20 }).notNull().default("subtotal"),
  categoryIds: jsonb("category_ids").$type<string[]>(),
  usesPerCustomer: integer("uses_per_customer"), // DESIGN: "Uses per customer"; null = no limit
  branchIds: jsonb("branch_ids").$type<string[]>(), // DESIGN: "Branches"; null = all branches
  showOnHome: boolean("show_on_home").notNull().default(false), // DESIGN: "Coupons for you" on Home
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ========== ORDERS ==========

export const fulfillmentTypeEnum = pgEnum("fulfillment_type", ["delivery", "pickup"]);
export const orderStatusEnum = pgEnum("order_status", [
  "pending_payment",
  "confirmed", // DESIGN: pay on delivery: accepted, paid to the rider at the door
  "paid",
  "packed",
  "ready_for_pickup", // DESIGN: pickup tracker "Ready for pickup"
  "dispatched",
  "delivered",
  "cancelled",
  "failed",
]);
export const paymentMethodEnum = pgEnum("payment_method", ["card", "bank_transfer", "mobile_money", "pay_on_delivery"]);

export const orders = pgTable(
  "orders",
  {
    id: id(),
    orderNumber: varchar("order_number", { length: 30 }).notNull().unique(), // "SS-1042"
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id),
    addressId: uuid("address_id").references(() => addresses.id), // null if pickup
    fulfillmentType: fulfillmentTypeEnum("fulfillment_type").notNull(),
    deliverySlotStart: timestamp("delivery_slot_start", { withTimezone: true }),
    deliverySlotEnd: timestamp("delivery_slot_end", { withTimezone: true }),
    deliveryDistanceKm: numeric("delivery_distance_km", { precision: 6, scale: 1 }), // DESIGN: "Delivery (4.2km)"
    note: varchar("note", { length: 500 }), // DESIGN: "Delivery note (optional)"
    paymentMethod: paymentMethodEnum("payment_method").notNull(), // DESIGN: chosen at "Review and pay"
    subtotal: money("subtotal").notNull(),
    discountAmount: money("discount_amount").notNull().default("0"),
    deliveryFee: money("delivery_fee").notNull().default("0"),
    totalAmount: money("total_amount").notNull(),
    promotionId: uuid("promotion_id").references(() => promotions.id),
    status: orderStatusEnum("status").notNull().default("pending_payment"),
    placedAfterHours: boolean("placed_after_hours").notNull().default(false), // DESIGN: "We are closed for today"
    pickingStartedAt: timestamp("picking_started_at", { withTimezone: true }), // DESIGN: "Being prepared"
    pickingStartedBy: uuid("picking_started_by").references(() => users.id, { onDelete: "set null" }),
    // DESIGN: picking refunds (lighter weighed items, unavailable items), sent when the order is packed
    refundDue: money("refund_due").notNull().default("0"),
    refundedAmount: money("refunded_amount").notNull().default("0"),
    refundStatus: varchar("refund_status", { length: 20 }), // pending_approval, sent, failed
    cancelReason: varchar("cancel_reason", { length: 60 }), // DESIGN: Cancel order "Reason"
    cancelNote: varchar("cancel_note", { length: 255 }), // DESIGN: "Note to the customer (optional)"
    waitAlertedAt: timestamp("wait_alerted_at", { withTimezone: true }), // DESIGN: "SS-1035 has waited 32 minutes"
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("orders_user_id_status_idx").on(t.userId, t.status)],
);

export const orderItems = pgTable("order_items", {
  id: id(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productVariantId: uuid("product_variant_id")
    .notNull()
    .references(() => productVariants.id),
  productNameSnapshot: varchar("product_name_snapshot", { length: 200 }).notNull(), // name at order time
  position: integer("position").notNull().default(0), // DESIGN: items listed in the order they were added
  quantity: integer("quantity").notNull(),
  unitPrice: money("unit_price").notNull(),
  lineTotal: money("line_total").notNull(),
  pickedAt: timestamp("picked_at", { withTimezone: true }), // DESIGN: "Items to pick" checkbox
  actualWeightKg: numeric("actual_weight_kg", { precision: 7, scale: 3 }), // DESIGN: weighed at packing ("0.92 kg")
  unavailable: boolean("unavailable").notNull().default(false), // DESIGN: "Mark unavailable"
  finalLineTotal: money("final_line_total"), // DESIGN: after weighing / unavailable; null = as ordered
});

// ========== PAYMENTS ==========

export const paymentStatusEnum = pgEnum("payment_status", ["initiated", "successful", "failed", "refunded"]);

export const payments = pgTable("payments", {
  id: id(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  gateway: varchar("gateway", { length: 30 }).notNull(), // paystack, flutterwave
  gatewayReference: varchar("gateway_reference", { length: 120 }).notNull().unique(), // idempotent webhooks
  amount: money("amount").notNull(),
  status: paymentStatusEnum("status").notNull().default("initiated"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  channel: varchar("channel", { length: 30 }), // DESIGN: "Paid by bank transfer"
  cardBrand: varchar("card_brand", { length: 30 }), // DESIGN: "by Visa ending 4417"
  cardLast4: varchar("card_last4", { length: 4 }),
  refundedAt: timestamp("refunded_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/** DESIGN: the time under each tracker step ("Packed 10:41am"). One row per status change. */
export const orderStatusEvents = pgTable(
  "order_status_events",
  {
    id: id(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: orderStatusEnum("status").notNull(),
    actorUserId: uuid("actor_user_id").references(() => users.id),
    note: varchar("note", { length: 255 }),
    createdAt: createdAt(),
  },
  (t) => [index("order_status_events_order_id_idx").on(t.orderId)],
);

// ========== DELIVERY / RIDERS ==========

export const riders = pgTable("riders", {
  id: id(),
  // Riders come from dispatch companies (no in-house riders). Each gets an account for the
  // rider app, created when they first sign in with the phone number staff registered.
  userId: uuid("user_id")
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  fullName: varchar("full_name", { length: 150 }).notNull().default(""),
  branchId: uuid("branch_id").references(() => branches.id), // DESIGN: "Usually works near"
  areaBranchIds: jsonb("area_branch_ids").$type<string[]>(), // DESIGN: rider Account "Usual area: Malali and Ungwan Rimi"
  phone: varchar("phone", { length: 20 }).notNull(),
  provider: varchar("provider", { length: 100 }), // DESIGN: riders come from dispatch companies ("Dispatch company")
  vehicle: varchar("vehicle", { length: 30 }).notNull().default("motorbike"),
  feePerDelivery: money("fee_per_delivery"), // DESIGN: third-party "Usual fee per delivery"
  idNumber: varchar("id_number", { length: 40 }), // DESIGN: "NIN or driver's licence number"
  isAvailable: boolean("is_available").notNull().default(true), // DESIGN: "Can be offered orders now"
  onDuty: boolean("on_duty").notNull().default(false), // DESIGN: rider app "On duty" switch
  onDutySince: timestamp("on_duty_since", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const deliveryStatusEnum = pgEnum("delivery_status", [
  "unassigned",
  "assigned",
  "accepted", // DESIGN: rider "Got it, heading to Malali"
  "at_branch", // DESIGN: rider "I'm at Malali branch"
  "picked_up",
  "en_route",
  "delivered",
  "failed",
]);

export const deliveries = pgTable("deliveries", {
  id: id(),
  orderId: uuid("order_id")
    .notNull()
    .unique()
    .references(() => orders.id, { onDelete: "cascade" }),
  riderId: uuid("rider_id").references(() => riders.id),
  status: deliveryStatusEnum("status").notNull().default("unassigned"),
  assignedAt: timestamp("assigned_at", { withTimezone: true }),
  assignedBy: uuid("assigned_by").references(() => users.id, { onDelete: "set null" }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  arrivedAtBranchAt: timestamp("arrived_at_branch_at", { withTimezone: true }),
  pickedUpAt: timestamp("picked_up_at", { withTimezone: true }),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  bags: integer("bags"), // DESIGN: "Bag 1 of 2", "2 bags, 5 items"
  thirdPartyFee: money("third_party_fee"), // DESIGN: "Fee agreed for this delivery"
  // DESIGN: Confirm delivered (pay on delivery): how they paid and who took it
  collectedMethod: varchar("collected_method", { length: 20 }), // transfer, card, cash
  collectedAmount: money("collected_amount"),
  handedTo: varchar("handed_to", { length: 20 }), // customer, someone_else
  failureReason: varchar("failure_reason", { length: 40 }), // DESIGN: "Can't deliver?" reasons
  failureNote: varchar("failure_note", { length: 255 }),
  failedAt: timestamp("failed_at", { withTimezone: true }),
  cashHandInId: uuid("cash_hand_in_id"),
  createdAt: createdAt(),
});

/** DESIGN: "Hand in ₦12,300 cash" / rider Account "Cash hand-ins". The manager confirms each one. */
export const cashHandIns = pgTable("cash_hand_ins", {
  id: id(),
  riderId: uuid("rider_id")
    .notNull()
    .references(() => riders.id, { onDelete: "cascade" }),
  amount: money("amount").notNull(),
  confirmedBy: uuid("confirmed_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

// ========== NOTIFICATIONS ==========

export const notifications = pgTable("notifications", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  orderId: uuid("order_id").references(() => orders.id),
  channel: varchar("channel", { length: 20 }).notNull(), // sms, email, whatsapp
  eventType: varchar("event_type", { length: 50 }).notNull(), // order_placed, payment_confirmed, dispatched, delivered
  status: varchar("status", { length: 20 }).notNull().default("pending"), // pending, sent, failed, skipped
  attempts: integer("attempts").notNull().default(0),
  lastError: varchar("last_error", { length: 255 }),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/**
 * DESIGN: the admin bell (Notifications panel) and the "New order" pop-up. Staff see
 * the ones for their branch; head office sees all. Read state is users.notifications_read_at.
 */
export const staffAlerts = pgTable(
  "staff_alerts",
  {
    id: id(),
    kind: varchar("kind", { length: 20 }).notNull(), // order, stock, rider
    type: varchar("type", { length: 40 }).notNull(), // new_order, order_waiting, rider_waiting, out_of_stock, low_stock, delivered, delivery_problem
    branchId: uuid("branch_id").references(() => branches.id, { onDelete: "cascade" }), // null = all branches
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "cascade" }),
    productVariantId: uuid("product_variant_id").references(() => productVariants.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 150 }).notNull(),
    detail: varchar("detail", { length: 200 }),
    openedAt: timestamp("opened_at", { withTimezone: true }), // new order pop-up: "stays until someone opens it"
    createdAt: createdAt(),
  },
  (t) => [index("staff_alerts_created_at_idx").on(t.createdAt)],
);

/** DESIGN: Inventory "Sync activity" and "Products not matched". One row per sync with the stock system. */
export const stockSyncRuns = pgTable("stock_sync_runs", {
  id: id(),
  source: varchar("source", { length: 30 }).notNull(), // "feed", "upload", "manual"
  productsSynced: integer("products_synced").notNull().default(0),
  newProducts: integer("new_products").notNull().default(0),
  unmatched: jsonb("unmatched").$type<{ sku: string; name: string }[]>(),
  error: varchar("error", { length: 255 }),
  triggeredBy: uuid("triggered_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

// ========== SEARCH ==========

/** DESIGN: "Popular searches" chips on the no-results screen; managed by staff. */
export const popularSearches = pgTable("popular_searches", {
  term: varchar("term", { length: 60 }).primaryKey(),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** What shoppers search for, so staff can see gaps in the range (searches with no results). */
export const searchLogs = pgTable("search_logs", {
  id: id(),
  query: varchar("query", { length: 120 }).notNull(),
  resultCount: integer("result_count").notNull(),
  createdAt: createdAt(),
});

// ========== AUDIT LOG ==========

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  actorUserId: uuid("actor_user_id").references(() => users.id),
  action: varchar("action", { length: 100 }).notNull(), // "price_updated", "order_cancelled"
  entityType: varchar("entity_type", { length: 50 }).notNull(),
  entityId: uuid("entity_id").notNull(),
  details: jsonb("details"),
  createdAt: createdAt(),
});

/** Keeps order numbers sequential (SS-1001, SS-1002…) without race conditions. */
export const orderNumberSeq = pgSequence("order_number_seq", { startWith: 1001 });

export const nextOrderNumberSql = sql<string>`'SS-' || nextval('order_number_seq')`;
