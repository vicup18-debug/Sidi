/**
 * Seed data mirroring the Figma design (Sidi & Sons > Home, Aisle, Checkout),
 * so a fresh setup renders the same screens the client signed off.
 * Branch locations and the demo shopper are PLACEHOLDERS until the client
 * supplies real store data. Safe to re-run: rows are upserted by natural keys.
 * Run with `pnpm db:seed`.
 */
import { and, eq, sql } from "drizzle-orm";
import { createDatabase, type Database } from "../src/db/client";
import {
  addresses,
  branches,
  categories,
  deliveries,
  inventory,
  orderItems,
  orders,
  products,
  productVariants,
  promotions,
  rolePermissions,
  users,
  type Role,
} from "../src/db/schema";
import { loadEnv } from "./env";

loadEnv();

const CATEGORIES = [
  { slug: "fresh-food", name: "Fresh food", image: "/catalog/mixed-vegetables.png" },
  { slug: "meat-and-fish", name: "Meat and fish", image: "/catalog/beef-cuts.png" },
  { slug: "drinks", name: "Drinks", image: "/catalog/orange-juice.png" },
  { slug: "snacks-and-pantry", name: "Snacks and pantry", image: "/catalog/trail-mix.png" },
  { slug: "household", name: "Household", image: "/catalog/household-bleach.png" },
  { slug: "health-and-beauty", name: "Health and beauty", image: "/catalog/vitamin-d3.png" },
  { slug: "baby-and-kids", name: "Baby and kids", image: "/catalog/baby-bath-cup.png" },
  { slug: "home-and-kitchen", name: "Home and kitchen", image: "/catalog/ceramic-mug.png" },
  { slug: "electronics", name: "Electronics", image: "/catalog/usb-card-reader.png" },
  { slug: "office-and-school", name: "Office and school", image: "/catalog/school-backpack.png" },
  { slug: "sports-and-outdoors", name: "Sports and outdoors", image: "/catalog/badminton-racket.png" },
] as const;

type CategorySlug = (typeof CATEGORIES)[number]["slug"];

interface SeedProduct {
  slug: string;
  name: string;
  category: CategorySlug;
  unit: string;
  price: number;
  was?: number;
  image: string;
  soldByWeight?: boolean;
  outOfStock?: boolean;
  popularity: number;
}

const PRODUCTS: SeedProduct[] = [
  {
    slug: "green-apples",
    name: "Green apples",
    category: "fresh-food",
    unit: "Pack of 4",
    price: 3240,
    was: 3600,
    image: "green-apples",
    popularity: 70,
  },
  {
    slug: "vitamin-d3-supplement",
    name: "Vitamin D3 supplement",
    category: "health-and-beauty",
    unit: "60 capsules",
    price: 7800,
    image: "vitamin-d3",
    popularity: 40,
  },
  {
    slug: "ground-spice-mix",
    name: "Ground spice mix",
    category: "snacks-and-pantry",
    unit: "Pack of 5",
    price: 4800,
    image: "ground-spice-mix",
    outOfStock: true,
    popularity: 35,
  },
  {
    slug: "household-bleach",
    name: "Household bleach",
    category: "household",
    unit: "3.8 litre bottle",
    price: 3570,
    was: 4200,
    image: "household-bleach",
    popularity: 45,
  },
  {
    slug: "mixed-vegetables",
    name: "Mixed vegetables",
    category: "fresh-food",
    unit: "Approx. 1kg, priced by weight",
    price: 2500,
    image: "mixed-vegetables",
    soldByWeight: true,
    popularity: 65,
  },
  {
    slug: "led-floodlight-50w",
    name: "LED floodlight, 50W",
    category: "electronics",
    unit: "Waterproof, with bracket",
    price: 9200,
    was: 11500,
    image: "led-floodlight",
    popularity: 30,
  },
  {
    slug: "school-backpack",
    name: "School backpack",
    category: "office-and-school",
    unit: "Blue, 20 litres",
    price: 15300,
    was: 18000,
    image: "school-backpack",
    popularity: 28,
  },
  {
    slug: "trail-mix",
    name: "Trail mix",
    category: "snacks-and-pantry",
    unit: "500g pouch",
    price: 4320,
    was: 4800,
    image: "trail-mix",
    popularity: 25,
  },
  {
    slug: "vegetable-tray",
    name: "Vegetable tray",
    category: "fresh-food",
    unit: "Ready-to-cook mix",
    price: 4050,
    was: 4500,
    image: "vegetable-tray",
    popularity: 24,
  },
  {
    slug: "baby-bath-cup",
    name: "Baby bath cup",
    category: "baby-and-kids",
    unit: "1 piece",
    price: 2250,
    was: 2500,
    image: "baby-bath-cup",
    popularity: 20,
  },
  {
    slug: "dining-chair",
    name: "Dining chair",
    category: "home-and-kitchen",
    unit: "White, wooden legs",
    price: 28000,
    was: 35000,
    image: "dining-chair",
    popularity: 12,
  },
  // "Popular this week" in the design.
  {
    slug: "ceramic-mug",
    name: "Ceramic mug",
    category: "home-and-kitchen",
    unit: "350ml, white and blue",
    price: 3500,
    image: "ceramic-mug",
    popularity: 100,
  },
  {
    slug: "fresh-beef-cuts",
    name: "Fresh beef cuts",
    category: "meat-and-fish",
    unit: "Approx. 1kg, priced by weight",
    price: 8550,
    was: 9500,
    image: "beef-cuts",
    soldByWeight: true,
    popularity: 95,
  },
  {
    slug: "badminton-racket",
    name: "Badminton racket",
    category: "sports-and-outdoors",
    unit: "Lightweight, with cover",
    price: 11900,
    was: 14000,
    image: "badminton-racket",
    popularity: 90,
  },
  {
    slug: "usb-card-reader",
    name: "USB card reader",
    category: "electronics",
    unit: "SD and microSD",
    price: 3200,
    image: "usb-card-reader",
    popularity: 85,
  },
  {
    slug: "fresh-orange-juice",
    name: "Fresh orange juice",
    category: "drinks",
    unit: "1 litre bottle",
    price: 3200,
    image: "orange-juice",
    popularity: 80,
  },
];

// PLACEHOLDER branches. The Abuja store is placed so the demo "Home" address in
// Wuse 2 is 4.2km away, matching the ₦1,200 delivery fee in the design.
const BRANCHES = [
  {
    key: "abuja",
    name: "Sidi and Sons, Abuja",
    address: "[Store address], Garki",
    city: "Abuja",
    latitude: "9.041800",
    longitude: "7.488000",
  },
  {
    key: "kaduna",
    name: "Sidi and Sons, Kaduna (head office)",
    address: "[Head office address]",
    city: "Kaduna",
    latitude: "10.515000",
    longitude: "7.435000",
  },
];

// Starting permission matrix. Align with docs/Roles-and-Permissions-Spec when the admin panel is built.
const PERMISSIONS: Record<Exclude<Role, "customer">, string[]> = {
  super_admin: [
    "catalog.view",
    "catalog.edit",
    "catalog.edit_price",
    "inventory.update",
    "orders.view",
    "orders.update_status",
    "orders.cancel",
    "orders.refund",
    "promotions.manage",
    "deliveries.assign",
    "customers.view",
    "branches.manage",
    "staff.manage",
    "reports.view",
  ],
  catalog_admin: [
    "catalog.view",
    "catalog.edit",
    "catalog.edit_price",
    "inventory.update",
    "promotions.manage",
    "reports.view",
  ],
  support_admin: ["orders.view", "orders.cancel", "orders.refund", "customers.view"],
  store_admin: [
    "catalog.view",
    "inventory.update",
    "orders.view",
    "orders.update_status",
    "deliveries.assign",
    "reports.view",
  ],
  fulfillment_staff: ["orders.view", "orders.update_status"],
  dispatch_admin: ["orders.view", "deliveries.assign"],
  rider: ["deliveries.update_own"],
};

const DEMO_PHONE = "+2348031234567";

async function seed(db: Database) {
  const branchIds = new Map<string, string>();
  for (const { key, ...branch } of BRANCHES) {
    const [existing] = await db.select().from(branches).where(eq(branches.name, branch.name));
    const [saved] = existing
      ? await db.update(branches).set(branch).where(eq(branches.id, existing.id)).returning()
      : await db.insert(branches).values(branch).returning();
    branchIds.set(key, saved!.id);
  }

  const categoryIds = new Map<string, string>();
  for (const [index, category] of CATEGORIES.entries()) {
    const values = { slug: category.slug, name: category.name, imageUrl: category.image, sortOrder: index };
    const [saved] = await db
      .insert(categories)
      .values(values)
      .onConflictDoUpdate({ target: categories.slug, set: values })
      .returning();
    categoryIds.set(category.slug, saved!.id);
  }

  const variantIds = new Map<string, string>();
  for (const product of PRODUCTS) {
    const values = {
      slug: product.slug,
      name: product.name,
      categoryId: categoryIds.get(product.category)!,
      basePrice: product.price.toFixed(2),
      imageUrl: `/catalog/${product.image}.png`,
      soldByWeight: Boolean(product.soldByWeight),
      popularity: product.popularity,
    };
    const [saved] = await db
      .insert(products)
      .values(values)
      .onConflictDoUpdate({ target: products.slug, set: values })
      .returning();
    const variant = {
      productId: saved!.id,
      sku: `SS-${product.slug.toUpperCase()}`.slice(0, 60),
      variantName: product.unit,
      price: product.price.toFixed(2),
      compareAtPrice: product.was ? product.was.toFixed(2) : null,
      isDefault: true,
    };
    const [savedVariant] = await db
      .insert(productVariants)
      .values(variant)
      .onConflictDoUpdate({ target: productVariants.sku, set: variant })
      .returning();
    variantIds.set(product.slug, savedVariant!.id);

    for (const branchId of branchIds.values()) {
      const quantityAvailable = product.outOfStock ? 0 : 50;
      await db
        .insert(inventory)
        .values({ branchId, productVariantId: savedVariant!.id, quantityAvailable })
        .onConflictDoUpdate({ target: [inventory.branchId, inventory.productVariantId], set: { quantityAvailable } });
    }
  }

  await db
    .insert(promotions)
    .values({
      code: "SIDI10",
      description: "10% off your first order above ₦10,000",
      discountType: "percentage",
      discountValue: "10",
      minOrderValue: "10000",
      firstOrderOnly: true,
    })
    .onConflictDoNothing({ target: promotions.code });

  const permissionRows = Object.entries(PERMISSIONS).flatMap(([role, permissions]) =>
    permissions.map((permission) => ({ role: role as Role, permission })),
  );
  await db.insert(rolePermissions).values(permissionRows).onConflictDoNothing();

  await seedDemoShopper(db, branchIds.get("abuja")!, variantIds);
  // Order numbers continue after the demo orders (SS-1041, SS-1042).
  await db.execute(sql`SELECT setval('order_number_seq', GREATEST(1042, (SELECT last_value FROM order_number_seq)))`);
  console.log(`Seeded ${BRANCHES.length} branches, ${CATEGORIES.length} categories, ${PRODUCTS.length} products.`);
}

/** "Ada Okafor" from the design: two saved addresses, a past order (Buy again) and one on the way. */
async function seedDemoShopper(db: Database, branchId: string, variantIds: Map<string, string>) {
  const [ada] = await db
    .insert(users)
    .values({ phone: DEMO_PHONE, fullName: "Ada Okafor", email: "ada@example.com" })
    .onConflictDoUpdate({ target: users.phone, set: { fullName: "Ada Okafor" } })
    .returning();
  const userId = ada!.id;

  const existing = await db.select({ id: addresses.id }).from(addresses).where(eq(addresses.userId, userId));
  if (existing.length === 0) {
    await db.insert(addresses).values([
      {
        userId,
        label: "Home",
        fullName: "Ada Okafor",
        phone: DEMO_PHONE,
        line1: "14 Aminu Kano Crescent",
        area: "Wuse 2",
        city: "Abuja",
        state: "FCT",
        latitude: "9.079000",
        longitude: "7.480000",
        isDefault: true,
      },
      {
        userId,
        label: "Work",
        name: "Office",
        fullName: "Ada Okafor",
        phone: DEMO_PHONE,
        line1: "Plot 5, Ahmadu Bello Way",
        area: "Central Area",
        city: "Abuja",
        state: "FCT",
        latitude: "9.056000",
        longitude: "7.492000",
      },
    ]);
  }
  const [home] = await db
    .select()
    .from(addresses)
    .where(and(eq(addresses.userId, userId), eq(addresses.label, "Home")));

  const [already] = await db.select({ id: orders.id }).from(orders).where(eq(orders.orderNumber, "SS-1041"));
  if (already) return;

  const line = (slug: string, name: string, quantity: number, price: number) => ({
    productVariantId: variantIds.get(slug)!,
    productNameSnapshot: name,
    quantity,
    unitPrice: price.toFixed(2),
    lineTotal: (price * quantity).toFixed(2),
  });
  const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  // Last week's delivered order, which feeds "Buy again".
  const [past] = await db
    .insert(orders)
    .values({
      orderNumber: "SS-1041",
      userId,
      branchId,
      addressId: home!.id,
      fulfillmentType: "delivery",
      deliveryDistanceKm: "4.2",
      paymentMethod: "card",
      status: "delivered",
      subtotal: "25150.00",
      deliveryFee: "1200.00",
      totalAmount: "26350.00",
      createdAt: lastWeek,
    })
    .returning();
  await db
    .insert(orderItems)
    .values(
      [
        line("green-apples", "Green apples", 2, 3240),
        line("vitamin-d3-supplement", "Vitamin D3 supplement", 1, 7800),
        line("ground-spice-mix", "Ground spice mix", 1, 4800),
        line("household-bleach", "Household bleach", 1, 3570),
        line("mixed-vegetables", "Mixed vegetables", 1, 2500),
      ].map((item) => ({ ...item, orderId: past!.id })),
    );
  await db.insert(deliveries).values({ orderId: past!.id, status: "delivered", deliveredAt: lastWeek });

  // Today's order, handed to the rider: the blue "on the way" banner on Home.
  const [current] = await db
    .insert(orders)
    .values({
      orderNumber: "SS-1042",
      userId,
      branchId,
      addressId: home!.id,
      fulfillmentType: "delivery",
      deliveryDistanceKm: "4.2",
      paymentMethod: "card",
      status: "dispatched",
      subtotal: "6700.00",
      deliveryFee: "1200.00",
      totalAmount: "7900.00",
    })
    .returning();
  await db
    .insert(orderItems)
    .values(
      [line("fresh-orange-juice", "Fresh orange juice", 1, 3200), line("ceramic-mug", "Ceramic mug", 1, 3500)].map(
        (item) => ({ ...item, orderId: current!.id }),
      ),
    );
  await db
    .insert(deliveries)
    .values({ orderId: current!.id, status: "en_route", pickedUpAt: new Date(Date.now() - 10 * 60 * 1000) });
}

async function main() {
  const { db, pool } = createDatabase();
  try {
    await seed(db);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
