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
  createdAt: createdAt(),
  updatedAt: updatedAt(),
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
    createdAt: createdAt(),
  },
  (t) => [index("addresses_user_id_idx").on(t.userId)],
);

// ========== BRANCHES ==========

export const branches = pgTable("branches", {
  id: id(),
  name: varchar("name", { length: 150 }).notNull(),
  address: varchar("address", { length: 255 }).notNull(),
  city: varchar("city", { length: 100 }).notNull(),
  latitude: coordinate("latitude"),
  longitude: coordinate("longitude"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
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
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("products_category_id_idx").on(t.categoryId)],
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
    sku: varchar("sku", { length: 60 }).notNull().unique(),
    price: money("price").notNull(),
    compareAtPrice: money("compare_at_price"), // DESIGN: struck-through "was" price on offers
    isDefault: boolean("is_default").notNull().default(false), // DESIGN: the variant a card's quick-add uses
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

export const discountTypeEnum = pgEnum("discount_type", ["percentage", "fixed_amount"]);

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
  startsAt: timestamp("starts_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
});

// ========== ORDERS ==========

export const fulfillmentTypeEnum = pgEnum("fulfillment_type", ["delivery", "pickup"]);
export const orderStatusEnum = pgEnum("order_status", [
  "pending_payment",
  "paid",
  "packed",
  "dispatched",
  "delivered",
  "cancelled",
  "failed",
]);
export const paymentMethodEnum = pgEnum("payment_method", ["card", "bank_transfer", "mobile_money"]);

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
  quantity: integer("quantity").notNull(),
  unitPrice: money("unit_price").notNull(),
  lineTotal: money("line_total").notNull(),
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
  createdAt: createdAt(),
});

// ========== DELIVERY / RIDERS ==========

export const riders = pgTable("riders", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  branchId: uuid("branch_id").references(() => branches.id),
  phone: varchar("phone", { length: 20 }).notNull(),
  isAvailable: boolean("is_available").notNull().default(true),
});

export const deliveryStatusEnum = pgEnum("delivery_status", [
  "unassigned",
  "assigned",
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
  pickedUpAt: timestamp("picked_up_at", { withTimezone: true }),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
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
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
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
