/**
 * Seed data mirroring the Figma design (Sidi & Sons), so a fresh setup renders
 * the same screens the client signed off. Branches, brands, subcategories,
 * product details and the demo shopper are PLACEHOLDERS until the client
 * supplies real data. Safe to re-run: rows are upserted by natural keys.
 * Run with `pnpm db:seed`.
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { hashPassword } from "../src/auth/crypto";
import { createDatabase, type Database } from "../src/db/client";
import {
  addresses,
  branches,
  categories,
  deliveries,
  inventory,
  notifications,
  orderItems,
  orderStatusEvents,
  orders,
  payments,
  popularSearches,
  productImages,
  products,
  productVariants,
  promotions,
  riders,
  rolePermissions,
  savedCards,
  savedItems,
  users,
  type Role,
} from "../src/db/schema";
import { loadEnv } from "./env";

loadEnv();

// ---------- Categories ----------

interface SeedCategory {
  slug: string;
  name: string;
  image: string;
  shortName?: string;
  showOnHome?: boolean;
  promo: { title: string; subtitle: string; image: string; href: string };
  /** Menu groups (the grey headings) and their subcategories. */
  groups: Record<string, string[]>;
}

const CATEGORIES: SeedCategory[] = [
  {
    slug: "fresh-food",
    name: "Fresh food",
    image: "/catalog/mixed-vegetables.png",
    showOnHome: true,
    promo: {
      title: "Vegetable tray from ₦4,050",
      subtitle: "Ready to cook, 10% off",
      image: "/catalog/vegetable-tray.png",
      href: "/p/vegetable-tray",
    },
    groups: {
      "Fruit and vegetables": ["Fruit", "Vegetables", "Herbs"],
      Bakery: ["Bread", "Cakes and pastries"],
      "Dairy and eggs": ["Milk", "Eggs", "Cheese and yoghurt"],
    },
  },
  {
    slug: "meat-and-fish",
    name: "Meat and fish",
    image: "/catalog/beef-cuts.png",
    showOnHome: true,
    promo: {
      title: "Fresh beef cuts from ₦8,550",
      subtitle: "Packed on the day of your order",
      image: "/catalog/beef-cuts.png",
      href: "/p/fresh-beef-cuts",
    },
    groups: {
      Meat: ["Beef", "Chicken", "Goat meat", "Turkey"],
      "Fish and seafood": ["Fresh fish", "Frozen fish", "Prawns"],
    },
  },
  {
    slug: "drinks",
    name: "Drinks",
    image: "/catalog/orange-juice.png",
    showOnHome: true,
    promo: {
      title: "Fresh orange juice from ₦3,200",
      subtitle: "1 litre bottle",
      image: "/catalog/orange-juice.png",
      href: "/p/fresh-orange-juice",
    },
    groups: {
      "Cold drinks": ["Juice", "Soft drinks", "Water"],
      "Hot drinks": ["Tea", "Coffee", "Chocolate drinks"],
    },
  },
  {
    slug: "snacks-and-pantry",
    name: "Snacks and pantry",
    shortName: "Snacks",
    image: "/catalog/trail-mix.png",
    showOnHome: true,
    promo: {
      title: "Trail mix from ₦4,320",
      subtitle: "10% off this week",
      image: "/catalog/trail-mix.png",
      href: "/p/trail-mix",
    },
    groups: {
      Snacks: ["Nuts and trail mix", "Biscuits", "Crisps"],
      Pantry: ["Rice and grains", "Cooking oil", "Spices and seasoning", "Pasta and noodles", "Canned food"],
    },
  },
  {
    slug: "household",
    name: "Household",
    image: "/catalog/household-bleach.png",
    showOnHome: true,
    promo: {
      title: "Household bleach from ₦3,570",
      subtitle: "15% off this week",
      image: "/catalog/household-bleach.png",
      href: "/p/household-bleach",
    },
    groups: {
      Cleaning: ["Bleach and disinfectants", "Laundry", "Dishwashing"],
      "Paper and disposables": ["Tissue", "Foil and wraps", "Bin liners"],
    },
  },
  {
    slug: "health-and-beauty",
    name: "Health and beauty",
    shortName: "Health",
    image: "/catalog/vitamin-d3.png",
    showOnHome: true,
    promo: {
      title: "Vitamins from ₦7,800",
      subtitle: "Vitamin D3, 60 capsules",
      image: "/catalog/vitamin-d3.png",
      href: "/p/vitamin-d3-supplement",
    },
    groups: {
      Health: ["Vitamins and supplements", "First aid", "Pain relief"],
      Beauty: ["Skin care", "Hair care", "Bath and body"],
    },
  },
  {
    slug: "baby-and-kids",
    name: "Baby and kids",
    image: "/catalog/baby-bath-cup.png",
    promo: {
      title: "Baby bath cup from ₦2,250",
      subtitle: "10% off this week",
      image: "/catalog/baby-bath-cup.png",
      href: "/p/baby-bath-cup",
    },
    groups: {
      Baby: ["Bath time", "Feeding", "Nappies and wipes"],
      Kids: ["Toys", "Kids clothing"],
    },
  },
  {
    slug: "home-and-kitchen",
    name: "Home and kitchen",
    shortName: "Home",
    image: "/catalog/ceramic-mug.png",
    showOnHome: true,
    // From the "Home: category menu open" frame.
    promo: {
      title: "Mugs and tableware from ₦3,500",
      subtitle: "New in this week",
      image: "/catalog/ceramic-mug.png",
      href: "/c/home-and-kitchen-mugs-and-tableware",
    },
    groups: {
      Kitchen: ["Cookware and pots", "Cutlery and utensils", "Mugs and tableware", "Food storage", "Small appliances"],
      Home: ["Bedding and towels", "Lighting", "Home decor", "Storage and organisation", "Furniture"],
      "Cleaning and laundry": ["Detergents", "Cleaning tools", "Air fresheners", "Bin bags"],
    },
  },
  {
    slug: "electronics",
    name: "Electronics",
    image: "/catalog/usb-card-reader.png",
    promo: {
      title: "LED floodlight from ₦9,200",
      subtitle: "20% off this week",
      image: "/catalog/led-floodlight.png",
      href: "/p/led-floodlight-50w",
    },
    groups: {
      Accessories: ["Phone accessories", "Computer accessories", "Memory cards and readers"],
      "Home electronics": ["Lighting", "Fans", "Power and batteries"],
    },
  },
  {
    slug: "office-and-school",
    name: "Office and school",
    shortName: "School",
    image: "/catalog/school-backpack.png",
    showOnHome: true,
    promo: {
      title: "School backpack from ₦15,300",
      subtitle: "15% off this week",
      image: "/catalog/school-backpack.png",
      href: "/p/school-backpack",
    },
    groups: {
      School: ["School bags", "Stationery", "Exercise books"],
      Office: ["Printer paper", "Desk supplies"],
    },
  },
  {
    slug: "sports-and-outdoors",
    name: "Sports and outdoors",
    image: "/catalog/badminton-racket.png",
    promo: {
      title: "Badminton racket from ₦11,900",
      subtitle: "15% off this week",
      image: "/catalog/badminton-racket.png",
      href: "/p/badminton-racket",
    },
    groups: {
      Sports: ["Racket sports", "Football", "Fitness"],
      Outdoors: ["Camping", "Garden"],
    },
  },
];

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
/** Subcategory slugs carry their category, so "Lighting" can live under two categories. */
const leafSlug = (category: string, leaf: string) => `${category}-${slugify(leaf)}`;

// ---------- Products ----------

interface SeedVariant {
  option?: string;
  unit: string;
  price: number;
  was?: number;
  isDefault?: boolean;
  sku: string;
}

interface SeedProduct {
  slug: string;
  name: string;
  category: string;
  subcategory: string;
  brand: string;
  image: string;
  gallery?: string[];
  unit: string;
  price: number;
  was?: number;
  soldByWeight?: boolean;
  perishable?: boolean;
  outOfStock?: boolean;
  popularity: number;
  /** Position in Home's "Deals this week" row. */
  dealRank?: number;
  description: string;
  features: string[];
  boxLabel: string;
  box: string[];
  optionLabel?: string;
  variants?: SeedVariant[];
}

// PLACEHOLDER brands and product copy, written for the demo until the client sends the catalogue.
const PRODUCTS: SeedProduct[] = [
  {
    slug: "green-apples",
    name: "Green apples",
    category: "fresh-food",
    subcategory: "Fruit",
    brand: "Sidi and Sons",
    image: "green-apples",
    unit: "Pack of 4",
    price: 3240,
    was: 3600,
    perishable: true,
    popularity: 70,
    description: "Crisp, tart green apples, picked for snacking, lunch boxes and baking.",
    features: ["Variety: Granny Smith", "Pack: 4 apples", "Storage: keep cool and dry"],
    boxLabel: "In the pack",
    box: ["4 x Green apples"],
  },
  {
    slug: "vitamin-d3-supplement",
    name: "Vitamin D3 supplement",
    category: "health-and-beauty",
    subcategory: "Vitamins and supplements",
    brand: "VitaDaily",
    image: "vitamin-d3",
    unit: "60 capsules",
    price: 7800,
    popularity: 40,
    description: "Daily vitamin D3 to support healthy bones and immunity. One capsule a day with food.",
    features: ["Strength: 1,000 IU per capsule", "Supply: 60 days", "Suitable for adults"],
    boxLabel: "What is in the box",
    box: ["1 x Bottle of 60 capsules"],
  },
  {
    slug: "ground-spice-mix",
    name: "Ground spice mix",
    category: "snacks-and-pantry",
    subcategory: "Spices and seasoning",
    brand: "Sidi and Sons",
    image: "ground-spice-mix",
    unit: "Pack of 5",
    price: 4800,
    outOfStock: true,
    popularity: 35,
    description: "Five everyday ground spices for soups, stews and jollof: pepper, ginger, curry, thyme and nutmeg.",
    features: ["Pack: 5 spices, 50g each", "Storage: keep sealed, away from heat"],
    boxLabel: "In the pack",
    box: ["5 x 50g spice pouches"],
  },
  {
    slug: "household-bleach",
    name: "Household bleach",
    category: "household",
    subcategory: "Bleach and disinfectants",
    brand: "CleanHome",
    image: "household-bleach",
    unit: "3.8 litre bottle",
    price: 3570,
    was: 4200,
    popularity: 45,
    description: "Regular bleach for whitening laundry and disinfecting kitchens, bathrooms and floors.",
    features: ["Size: 3.8 litres", "Use diluted, see label", "Keep out of reach of children"],
    boxLabel: "What is in the box",
    box: ["1 x 3.8 litre bottle"],
  },
  {
    slug: "mixed-vegetables",
    name: "Mixed vegetables",
    category: "fresh-food",
    subcategory: "Vegetables",
    brand: "Sidi and Sons",
    image: "mixed-vegetables",
    unit: "Approx. 1kg, priced by weight",
    price: 2500,
    soldByWeight: true,
    perishable: true,
    popularity: 65,
    description: "A mix of the week's fresh vegetables: carrots, peppers, cabbage, cauliflower and more.",
    features: ["Weight: approx. 1kg", "Storage: keep refrigerated", "Best used within 4 days"],
    boxLabel: "In the pack",
    box: ["1 x Bag of mixed vegetables, approx. 1kg"],
  },
  {
    slug: "led-floodlight-50w",
    name: "LED floodlight, 50W",
    category: "electronics",
    subcategory: "Lighting",
    brand: "BrightBeam",
    image: "led-floodlight",
    gallery: ["led-floodlight-1", "led-floodlight-2", "led-floodlight-3", "led-floodlight-4"],
    unit: "Waterproof, with bracket",
    price: 9200,
    was: 11500,
    popularity: 30,
    dealRank: 1,
    // From the "Product page (sidebar collapsed)" frame.
    description:
      "A bright outdoor floodlight for compounds, gates, car parks and shop fronts. The weatherproof housing handles rain and dust, and the adjustable bracket mounts on a wall or pole.",
    features: [
      "Power: 50W",
      "Weatherproof rating: IP65, for outdoor use",
      "Light colour: warm white or cool white",
      "Mounting: adjustable bracket, screws included",
    ],
    boxLabel: "What is in the box",
    box: ["1 x LED floodlight", "1 x Mounting bracket and screws"],
    optionLabel: "Light colour",
    variants: [
      {
        option: "Warm white",
        unit: "Waterproof, with bracket",
        price: 9200,
        was: 11500,
        sku: "SS-LED-FLOODLIGHT-50W-WW",
      },
      {
        option: "Cool white",
        unit: "Waterproof, with bracket",
        price: 9200,
        was: 11500,
        isDefault: true,
        sku: "SS-LED-FLOODLIGHT-50W",
      },
    ],
  },
  {
    slug: "school-backpack",
    name: "School backpack",
    category: "office-and-school",
    subcategory: "School bags",
    brand: "SchoolMate",
    image: "school-backpack",
    unit: "Blue, 20 litres",
    price: 15300,
    was: 18000,
    popularity: 28,
    dealRank: 2,
    description: "A roomy, padded backpack for books, a laptop and lunch, with a bottle pocket on each side.",
    features: ["Capacity: 20 litres", "Padded straps and back", "Water-resistant fabric"],
    boxLabel: "What is in the box",
    box: ["1 x Backpack"],
  },
  {
    slug: "trail-mix",
    name: "Trail mix",
    category: "snacks-and-pantry",
    subcategory: "Nuts and trail mix",
    brand: "Sidi and Sons",
    image: "trail-mix",
    unit: "500g pouch",
    price: 4320,
    was: 4800,
    popularity: 25,
    dealRank: 3,
    description: "Roasted groundnuts, cashews, raisins and seeds. A filling snack for work, school or travel.",
    features: ["Weight: 500g", "Resealable pouch", "Contains nuts"],
    boxLabel: "In the pack",
    box: ["1 x 500g pouch"],
  },
  {
    slug: "vegetable-tray",
    name: "Vegetable tray",
    category: "fresh-food",
    subcategory: "Vegetables",
    brand: "Sidi and Sons",
    image: "vegetable-tray",
    unit: "Ready-to-cook mix",
    price: 4050,
    was: 4500,
    perishable: true,
    popularity: 24,
    dealRank: 4,
    description: "Washed and cut carrots, leeks, peppers and greens, ready for soup or stir fry.",
    features: ["Washed and cut", "Storage: keep refrigerated", "Best used within 2 days"],
    boxLabel: "In the pack",
    box: ["1 x Tray of mixed vegetables"],
  },
  {
    slug: "baby-bath-cup",
    name: "Baby bath cup",
    category: "baby-and-kids",
    subcategory: "Bath time",
    brand: "LittleOnes",
    image: "baby-bath-cup",
    unit: "1 piece",
    price: 2250,
    was: 2500,
    popularity: 20,
    dealRank: 5,
    description: "A soft-edged rinse cup that keeps water out of baby's eyes at bath time.",
    features: ["BPA-free plastic", "Soft rubber edge", "Easy-grip handle"],
    boxLabel: "What is in the box",
    box: ["1 x Bath cup"],
  },
  {
    slug: "dining-chair",
    name: "Dining chair",
    category: "home-and-kitchen",
    subcategory: "Furniture",
    brand: "HomeCraft",
    image: "dining-chair",
    unit: "White, wooden legs",
    price: 28000,
    was: 35000,
    popularity: 12,
    description: "A moulded white chair with solid wooden legs, for the dining table, kitchen or study.",
    features: ["Seat height: 45cm", "Wipe-clean seat", "Assembly: legs screw on"],
    boxLabel: "What is in the box",
    box: ["1 x Chair seat", "4 x Wooden legs and fittings"],
  },
  {
    slug: "ceramic-mug",
    name: "Ceramic mug",
    category: "home-and-kitchen",
    subcategory: "Mugs and tableware",
    brand: "HomeCraft",
    image: "ceramic-mug",
    unit: "350ml, white and blue",
    price: 3500,
    popularity: 100,
    description: "A sturdy everyday mug, white outside and blue inside, for tea, coffee or pap.",
    features: ["Capacity: 350ml", "Dishwasher and microwave safe"],
    boxLabel: "What is in the box",
    box: ["1 x Mug"],
  },
  {
    slug: "fresh-beef-cuts",
    name: "Fresh beef cuts",
    category: "meat-and-fish",
    subcategory: "Beef",
    brand: "Sidi and Sons",
    image: "beef-cuts",
    gallery: ["beef-cuts-1", "beef-cuts-2", "beef-cuts-3", "beef-cuts-4"],
    unit: "Approx. 1kg, priced by weight",
    price: 8550,
    was: 9500,
    soldByWeight: true,
    perishable: true,
    popularity: 95,
    // From the "Product page: sold by weight" frame.
    description:
      "Fresh beef cut into stew-sized pieces, ready for pepper soup, stew or suya. Packed in a sealed tray on the day of your order.",
    features: [
      "Cut: assorted stew pieces",
      "Pack: sealed tray, approx. 1kg",
      "Storage: keep refrigerated",
      "Best used within 2 days",
    ],
    boxLabel: "In the pack",
    box: ["1 x Tray of beef cuts, approx. 1kg"],
    optionLabel: "Pack size (approx.)",
    // PLACEHOLDER prices for the 500g and 2kg packs.
    variants: [
      {
        option: "500g",
        unit: "Approx. 500g, priced by weight",
        price: 4300,
        was: 4750,
        sku: "SS-FRESH-BEEF-CUTS-500G",
      },
      {
        option: "1kg",
        unit: "Approx. 1kg, priced by weight",
        price: 8550,
        was: 9500,
        isDefault: true,
        sku: "SS-FRESH-BEEF-CUTS",
      },
      { option: "2kg", unit: "Approx. 2kg, priced by weight", price: 16900, was: 19000, sku: "SS-FRESH-BEEF-CUTS-2KG" },
    ],
  },
  {
    slug: "badminton-racket",
    name: "Badminton racket",
    category: "sports-and-outdoors",
    subcategory: "Racket sports",
    brand: "ProServe",
    image: "badminton-racket",
    unit: "Lightweight, with cover",
    price: 11900,
    was: 14000,
    popularity: 90,
    description: "A light aluminium racket for beginners and weekend players, with a zip cover.",
    features: ["Weight: 95g", "Frame: aluminium", "Grip: cushioned"],
    boxLabel: "What is in the box",
    box: ["1 x Racket", "1 x Cover"],
  },
  {
    slug: "usb-card-reader",
    name: "USB card reader",
    category: "electronics",
    subcategory: "Memory cards and readers",
    brand: "DataLink",
    image: "usb-card-reader",
    unit: "SD and microSD",
    price: 3200,
    popularity: 85,
    description: "Read SD and microSD cards on any computer with a USB port. No drivers needed.",
    features: ["Slots: SD and microSD", "Connection: USB 3.0", "Works with Windows and Mac"],
    boxLabel: "What is in the box",
    box: ["1 x Card reader"],
  },
  {
    slug: "fresh-orange-juice",
    name: "Fresh orange juice",
    category: "drinks",
    subcategory: "Juice",
    brand: "Sidi and Sons",
    image: "orange-juice",
    unit: "1 litre bottle",
    price: 3200,
    perishable: true,
    popularity: 80,
    description: "Freshly squeezed orange juice with no added sugar. Shake well and keep cold.",
    features: ["Size: 1 litre", "No added sugar", "Storage: keep refrigerated, use within 3 days of opening"],
    boxLabel: "In the pack",
    box: ["1 x 1 litre bottle"],
  },
  // From the "Search results" frame.
  {
    slug: "leafy-greens-bundle",
    name: "Leafy greens bundle",
    category: "fresh-food",
    subcategory: "Vegetables",
    brand: "Sidi and Sons",
    image: "leafy-greens",
    unit: "Approx. 500g, priced by weight",
    price: 1200,
    soldByWeight: true,
    perishable: true,
    popularity: 22,
    description: "Broccoli, spinach and green beans, bundled fresh for stir fries, soups and sides.",
    features: ["Weight: approx. 500g", "Storage: keep refrigerated", "Best used within 3 days"],
    boxLabel: "In the pack",
    box: ["1 x Bundle of leafy greens, approx. 500g"],
  },
  {
    slug: "fruit-selection",
    name: "Fruit selection",
    category: "fresh-food",
    subcategory: "Fruit",
    brand: "Sidi and Sons",
    image: "fruit-selection",
    unit: "Oranges, kiwi, strawberries",
    price: 5500,
    perishable: true,
    popularity: 18,
    description: "A colourful mix of oranges, lemons, kiwi and strawberries for the week.",
    features: ["Mixed seasonal fruit", "Storage: keep cool", "Best used within 4 days"],
    boxLabel: "In the pack",
    box: ["1 x Selection of mixed fruit"],
  },
];

// ---------- Branches ----------

// PLACEHOLDER branches. The delivery store sits 4.2km from the demo "Home" address
// (the design's ₦1,200 delivery fee); the pickup branches are 1.2, 4.8 and 9.6km away
// as on the "Checkout 1: Pickup" frame.
const BRANCHES = [
  {
    key: "abuja",
    name: "Sidi and Sons, Abuja",
    area: null,
    address: "[Store address], Garki",
    city: "Abuja",
    latitude: "9.041800",
    longitude: "7.488000",
    closesAt: "20:00",
    offersPickup: false,
    offersDelivery: true,
  },
  {
    key: "wuse-2",
    name: "[Branch name]",
    area: "Wuse 2",
    address: "[Branch address], Wuse 2",
    city: "Abuja",
    latitude: "9.079000",
    longitude: "7.490929",
    closesAt: "20:00",
    offersPickup: true,
    offersDelivery: false,
  },
  {
    key: "garki",
    name: "[Branch name]",
    area: "Garki",
    address: "[Branch address], Garki",
    city: "Abuja",
    latitude: "9.036488",
    longitude: "7.487590",
    closesAt: "20:00",
    offersPickup: true,
    offersDelivery: false,
  },
  {
    key: "gwarinpa",
    name: "[Branch name]",
    area: "Gwarinpa",
    address: "[Branch address], Gwarinpa",
    city: "Abuja",
    latitude: "9.145132",
    longitude: "7.423791",
    closesAt: "21:00",
    offersPickup: true,
    offersDelivery: false,
  },
  {
    key: "kaduna",
    name: "Sidi and Sons, Kaduna (head office)",
    area: null,
    address: "[Head office address]",
    city: "Kaduna",
    latitude: "10.515000",
    longitude: "7.435000",
    closesAt: "20:00",
    offersPickup: true,
    offersDelivery: true,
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

const POPULAR_SEARCHES = ["Rice", "Cooking oil", "Detergent", "Bottled water", "Tomatoes"];

const DEMO_PHONE = "+2348031234567";
/** Development-only password for the demo shopper (sign in with ada.okafor@gmail.com). */
export const DEMO_PASSWORD = "SidiDemo2026!";

async function seed(db: Database) {
  const branchIds = new Map<string, string>();
  for (const { key, ...branch } of BRANCHES) {
    const [existing] = await db
      .select()
      .from(branches)
      .where(and(eq(branches.name, branch.name), branch.area ? eq(branches.area, branch.area) : isNull(branches.area)));
    const [saved] = existing
      ? await db.update(branches).set(branch).where(eq(branches.id, existing.id)).returning()
      : await db.insert(branches).values(branch).returning();
    branchIds.set(key, saved!.id);
  }

  const categoryIds = new Map<string, string>();
  for (const [index, category] of CATEGORIES.entries()) {
    const values = {
      slug: category.slug,
      name: category.name,
      imageUrl: category.image,
      sortOrder: index,
      shortName: category.shortName ?? null,
      showOnHome: Boolean(category.showOnHome),
      menuPromoTitle: category.promo.title,
      menuPromoSubtitle: category.promo.subtitle,
      menuPromoImageUrl: category.promo.image,
      menuPromoHref: category.promo.href,
      parentId: null,
    };
    const [saved] = await db
      .insert(categories)
      .values(values)
      .onConflictDoUpdate({ target: categories.slug, set: values })
      .returning();
    categoryIds.set(category.slug, saved!.id);

    // Groups are the menu headings; subcategories hang off them.
    for (const [groupIndex, [group, leaves]] of Object.entries(category.groups).entries()) {
      const groupValues = {
        slug: `${category.slug}--${slugify(group)}`,
        name: group,
        parentId: saved!.id,
        sortOrder: groupIndex,
      };
      const [savedGroup] = await db
        .insert(categories)
        .values(groupValues)
        .onConflictDoUpdate({ target: categories.slug, set: groupValues })
        .returning();
      for (const [leafIndex, leaf] of leaves.entries()) {
        const leafValues = {
          slug: leafSlug(category.slug, leaf),
          name: leaf,
          parentId: savedGroup!.id,
          sortOrder: leafIndex,
        };
        const [savedLeaf] = await db
          .insert(categories)
          .values(leafValues)
          .onConflictDoUpdate({ target: categories.slug, set: leafValues })
          .returning();
        categoryIds.set(leafValues.slug, savedLeaf!.id);
      }
    }
  }

  const variantIds = new Map<string, string>();
  for (const product of PRODUCTS) {
    const categoryId = categoryIds.get(leafSlug(product.category, product.subcategory));
    if (!categoryId) throw new Error(`Unknown subcategory ${product.category} / ${product.subcategory}`);
    const values = {
      slug: product.slug,
      name: product.name,
      categoryId,
      brand: product.brand,
      description: product.description,
      basePrice: product.price.toFixed(2),
      imageUrl: `/catalog/${product.image}.png`,
      soldByWeight: Boolean(product.soldByWeight),
      isPerishable: Boolean(product.perishable),
      popularity: product.popularity,
      dealRank: product.dealRank ?? null,
      optionLabel: product.optionLabel ?? null,
      keyFeatures: product.features,
      boxLabel: product.boxLabel,
      boxContents: product.box,
    };
    const [saved] = await db
      .insert(products)
      .values(values)
      .onConflictDoUpdate({ target: products.slug, set: values })
      .returning();

    await db.delete(productImages).where(eq(productImages.productId, saved!.id));
    const gallery = product.gallery ?? [product.image];
    await db
      .insert(productImages)
      .values(gallery.map((image, sortOrder) => ({ productId: saved!.id, url: `/catalog/${image}.png`, sortOrder })));

    const variants: SeedVariant[] = product.variants ?? [
      {
        unit: product.unit,
        price: product.price,
        was: product.was,
        isDefault: true,
        sku: `SS-${product.slug.toUpperCase()}`.slice(0, 60),
      },
    ];
    for (const [position, variant] of variants.entries()) {
      const row = {
        productId: saved!.id,
        position,
        sku: variant.sku,
        variantName: variant.unit,
        optionValue: variant.option ?? null,
        price: variant.price.toFixed(2),
        compareAtPrice: variant.was ? variant.was.toFixed(2) : null,
        isDefault: Boolean(variant.isDefault),
      };
      const [savedVariant] = await db
        .insert(productVariants)
        .values(row)
        .onConflictDoUpdate({ target: productVariants.sku, set: row })
        .returning();
      if (variant.isDefault) variantIds.set(product.slug, savedVariant!.id);
      variantIds.set(`${product.slug}:${variant.option ?? ""}`, savedVariant!.id);

      for (const branchId of branchIds.values()) {
        const quantityAvailable = product.outOfStock ? 0 : 50;
        await db
          .insert(inventory)
          .values({ branchId, productVariantId: savedVariant!.id, quantityAvailable })
          .onConflictDoUpdate({
            target: [inventory.branchId, inventory.productVariantId],
            set: { quantityAvailable },
          });
      }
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

  for (const [sortOrder, term] of POPULAR_SEARCHES.entries()) {
    await db
      .insert(popularSearches)
      .values({ term, sortOrder })
      .onConflictDoUpdate({ target: popularSearches.term, set: { sortOrder } });
  }

  const riderId = await seedRider(db, branchIds.get("abuja")!);
  await seedStaff(db);
  if (process.env.NODE_ENV !== "production") {
    await seedDemoShopper(db, branchIds, variantIds, riderId);
  }
  // Order numbers continue after the demo orders (up to SS-1043).
  await db.execute(sql`SELECT setval('order_number_seq', GREATEST(1043, (SELECT last_value FROM order_number_seq)))`);
  console.log(
    `Seeded ${BRANCHES.length} branches, ${CATEGORIES.length} categories with subcategories, ${PRODUCTS.length} products.`,
  );
}

/** "Musa is delivering your order" on the tracking frame. PLACEHOLDER rider. */
async function seedRider(db: Database, branchId: string): Promise<string> {
  const phone = "+2348055550100";
  const [user] = await db
    .insert(users)
    .values({ phone, fullName: "Musa Ibrahim", role: "rider", phoneVerifiedAt: new Date() })
    .onConflictDoUpdate({ target: users.phone, set: { fullName: "Musa Ibrahim", role: "rider" } })
    .returning();
  const [rider] = await db
    .insert(riders)
    .values({ userId: user!.id, branchId, phone })
    .onConflictDoUpdate({ target: riders.userId, set: { branchId, phone } })
    .returning();
  return rider!.id;
}

/** A store manager for moving orders through packing and dispatch, only when a password is provided. */
async function seedStaff(db: Database) {
  const password = process.env.SEED_STAFF_PASSWORD?.trim();
  if (!password) return;
  const email = process.env.SEED_STAFF_EMAIL?.trim() || "manager@sidiandsons.example";
  const passwordHash = await hashPassword(password);
  await db
    .insert(users)
    .values({ email, fullName: "Store manager", role: "store_admin", passwordHash })
    .onConflictDoUpdate({ target: users.email, set: { role: "store_admin", passwordHash } });
  console.log(`Staff user ${email} ready.`);
}

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

/**
 * "Ada Okafor" from the design: two saved addresses, seven saved items, a saved Visa card,
 * order SS-1043 being prepared, SS-1042 on the way with Musa, and delivered orders.
 */
async function seedDemoShopper(
  db: Database,
  branchIds: Map<string, string>,
  variantIds: Map<string, string>,
  riderId: string,
) {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const profile = {
    fullName: "Ada Okafor",
    email: "ada.okafor@gmail.com",
    passwordHash,
    phoneVerifiedAt: new Date("2026-08-01T09:00:00Z"),
  };
  const [ada] = await db
    .insert(users)
    .values({ phone: DEMO_PHONE, ...profile })
    .onConflictDoUpdate({ target: users.phone, set: profile })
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
        landmark: "Opposite Banex Plaza",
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

  // Saved items from the "Saved items" frame.
  const savedSlugs = [
    "led-floodlight-50w",
    "fresh-orange-juice",
    "ground-spice-mix",
    "badminton-racket",
    "usb-card-reader",
    "trail-mix",
    "vitamin-d3-supplement",
  ];
  const savedProducts = await db
    .select({ id: products.id, slug: products.slug })
    .from(products)
    .where(inArray(products.slug, savedSlugs));
  for (const [index, slug] of savedSlugs.entries()) {
    const product = savedProducts.find((row) => row.slug === slug)!;
    await db
      .insert(savedItems)
      .values({ userId, productId: product.id, createdAt: minutesAgo(1000 - index) })
      .onConflictDoNothing();
  }

  // The Visa card on Account > Saved cards. Not a real authorisation.
  await db
    .insert(savedCards)
    .values({
      userId,
      authorizationCode: "AUTH_demo_visa_4417",
      signature: "SIG_demo_visa_4417",
      brand: "visa",
      last4: "4417",
      expMonth: "08",
      expYear: "2028",
      bank: "Demo Bank",
      isDefault: true,
    })
    .onConflictDoNothing();

  // Demo orders are recreated on every run (development only), replacing any order that
  // took one of their numbers, so the screens always show the design's data.
  const demoNumbers = ["SS-1007", "SS-1019", "SS-1031", "SS-1041", "SS-1042", "SS-1043"];
  const stale = await db.select({ id: orders.id }).from(orders).where(inArray(orders.orderNumber, demoNumbers));
  if (stale.length > 0) {
    const ids = stale.map((row) => row.id);
    await db.delete(notifications).where(inArray(notifications.orderId, ids));
    await db.delete(orders).where(inArray(orders.id, ids));
  }

  const abuja = branchIds.get("abuja")!;
  const line = (slug: string, name: string, quantity: number, price: number) => ({
    productVariantId: variantIds.get(slug)!,
    productNameSnapshot: name,
    quantity,
    unitPrice: price.toFixed(2),
    lineTotal: (price * quantity).toFixed(2),
  });

  interface DemoOrder {
    number: string;
    status: "paid" | "dispatched" | "delivered";
    fulfillmentType: "delivery" | "pickup";
    branch: string;
    placed: Date;
    lines: ReturnType<typeof line>[];
    deliveryFee: number;
    distanceKm?: string;
    discount?: number;
    method: "card" | "bank_transfer";
    card?: boolean;
    events: [string, Date][];
    delivery?: { status: "en_route" | "delivered"; pickedUpAt?: Date; deliveredAt?: Date };
  }

  const at = (iso: string) => new Date(iso);
  const DEMO_ORDERS: DemoOrder[] = [
    // Delivered tab.
    {
      number: "SS-1007",
      status: "delivered",
      fulfillmentType: "delivery",
      branch: abuja,
      placed: at("2026-09-02T09:20:00+01:00"),
      lines: [
        line("ceramic-mug", "Ceramic mug", 1, 3500),
        line("mixed-vegetables", "Mixed vegetables", 1, 2500),
        line("trail-mix", "Trail mix", 1, 4800),
        line("dining-chair", "Dining chair", 1, 24000),
        line("household-bleach", "Household bleach", 1, 4200),
        line("baby-bath-cup", "Baby bath cup", 1, 2500),
        line("usb-card-reader", "USB card reader", 1, 3200),
        line("green-apples", "Green apples", 1, 3600),
        line("fresh-orange-juice", "Fresh orange juice", 1, 3200),
        line("ground-spice-mix", "Ground spice mix", 1, 2200),
        line("vegetable-tray", "Vegetable tray", 1, 2000),
      ],
      deliveryFee: 1200,
      distanceKm: "4.2",
      method: "card",
      card: true,
      events: [
        ["paid", at("2026-09-02T09:21:00+01:00")],
        ["packed", at("2026-09-02T09:55:00+01:00")],
        ["dispatched", at("2026-09-02T10:10:00+01:00")],
        ["delivered", at("2026-09-02T10:52:00+01:00")],
      ],
      delivery: {
        status: "delivered",
        pickedUpAt: at("2026-09-02T10:10:00+01:00"),
        deliveredAt: at("2026-09-02T10:52:00+01:00"),
      },
    },
    {
      number: "SS-1019",
      status: "delivered",
      fulfillmentType: "pickup",
      branch: branchIds.get("wuse-2")!,
      placed: at("2026-09-14T15:02:00+01:00"),
      lines: [
        line("badminton-racket", "Badminton racket", 1, 5000),
        line("household-bleach", "Household bleach", 1, 3510),
        line("green-apples", "Green apples", 1, 3240),
      ],
      deliveryFee: 0,
      method: "card",
      card: true,
      events: [
        ["paid", at("2026-09-14T15:03:00+01:00")],
        ["packed", at("2026-09-14T15:30:00+01:00")],
        ["ready_for_pickup", at("2026-09-14T15:31:00+01:00")],
        ["delivered", at("2026-09-14T17:45:00+01:00")],
      ],
    },
    {
      number: "SS-1031",
      status: "delivered",
      fulfillmentType: "delivery",
      branch: abuja,
      placed: at("2026-09-28T11:40:00+01:00"),
      lines: [
        line("fresh-orange-juice", "Fresh orange juice", 2, 3200),
        line("fresh-beef-cuts", "Fresh beef cuts", 2, 9500),
        line("led-floodlight-50w", "LED floodlight, 50W", 1, 11500),
        line("vitamin-d3-supplement", "Vitamin D3 supplement", 3, 1800),
      ],
      deliveryFee: 0,
      distanceKm: "4.2",
      method: "bank_transfer",
      events: [
        ["paid", at("2026-09-28T11:44:00+01:00")],
        ["packed", at("2026-09-28T12:20:00+01:00")],
        ["dispatched", at("2026-09-28T12:35:00+01:00")],
        ["delivered", at("2026-09-28T13:15:00+01:00")],
      ],
      delivery: {
        status: "delivered",
        pickedUpAt: at("2026-09-28T12:35:00+01:00"),
        deliveredAt: at("2026-09-28T13:15:00+01:00"),
      },
    },
    // Last week's order: the Home page's "Buy again" row ("Reorder your last order").
    {
      number: "SS-1041",
      status: "delivered",
      fulfillmentType: "delivery",
      branch: abuja,
      placed: minutesAgo(7 * 24 * 60),
      lines: [
        line("green-apples", "Green apples", 2, 3240),
        line("vitamin-d3-supplement", "Vitamin D3 supplement", 1, 7800),
        line("ground-spice-mix", "Ground spice mix", 1, 4800),
        line("household-bleach", "Household bleach", 1, 3570),
        line("mixed-vegetables", "Mixed vegetables", 1, 2500),
      ],
      deliveryFee: 1200,
      distanceKm: "4.2",
      method: "card",
      card: true,
      events: [
        ["paid", minutesAgo(7 * 24 * 60 - 1)],
        ["packed", minutesAgo(7 * 24 * 60 - 35)],
        ["dispatched", minutesAgo(7 * 24 * 60 - 50)],
        ["delivered", minutesAgo(7 * 24 * 60 - 95)],
      ],
      delivery: {
        status: "delivered",
        pickedUpAt: minutesAgo(7 * 24 * 60 - 50),
        deliveredAt: minutesAgo(7 * 24 * 60 - 95),
      },
    },
    // "Order SS-1042 is on the way" (Home banner and Order tracking frame).
    {
      number: "SS-1042",
      status: "dispatched",
      fulfillmentType: "delivery",
      branch: abuja,
      placed: minutesAgo(70),
      lines: [
        line("trail-mix", "Trail mix", 2, 4320),
        line("household-bleach", "Household bleach", 1, 4200),
        line("fresh-beef-cuts", "Fresh beef cuts", 1, 9500),
        line("vegetable-tray", "Vegetable tray", 2, 4050),
      ],
      deliveryFee: 1500,
      distanceKm: "5.6",
      method: "bank_transfer",
      events: [
        ["paid", minutesAgo(62)],
        ["packed", minutesAgo(31)],
        ["dispatched", minutesAgo(7)],
      ],
      delivery: { status: "en_route", pickedUpAt: minutesAgo(7) },
    },
    // "Thank you, Ada. Your order is in." (Order confirmed frame), being prepared.
    {
      number: "SS-1043",
      status: "paid",
      fulfillmentType: "delivery",
      branch: abuja,
      placed: minutesAgo(4),
      lines: [
        line("green-apples", "Green apples", 2, 3240),
        line("ceramic-mug", "Ceramic mug", 1, 3500),
        line("mixed-vegetables", "Mixed vegetables", 1, 2500),
        line("vitamin-d3-supplement", "Vitamin D3 supplement", 1, 7800),
      ],
      deliveryFee: 1200,
      distanceKm: "4.2",
      discount: 2028,
      method: "card",
      card: true,
      events: [["paid", minutesAgo(3)]],
    },
  ];

  const [sidi10] = await db.select().from(promotions).where(eq(promotions.code, "SIDI10"));
  for (const demo of DEMO_ORDERS) {
    const subtotal = demo.lines.reduce((sum, item) => sum + Number(item.lineTotal), 0);
    const total = subtotal - (demo.discount ?? 0) + demo.deliveryFee;
    const [order] = await db
      .insert(orders)
      .values({
        orderNumber: demo.number,
        userId,
        branchId: demo.branch,
        addressId: demo.fulfillmentType === "delivery" ? home!.id : null,
        fulfillmentType: demo.fulfillmentType,
        deliveryDistanceKm: demo.distanceKm,
        paymentMethod: demo.method,
        status: demo.status,
        subtotal: subtotal.toFixed(2),
        discountAmount: (demo.discount ?? 0).toFixed(2),
        deliveryFee: demo.deliveryFee.toFixed(2),
        totalAmount: total.toFixed(2),
        promotionId: demo.discount ? sidi10!.id : null,
        createdAt: demo.placed,
        updatedAt: demo.events.at(-1)?.[1] ?? demo.placed,
      })
      .returning();
    await db.insert(orderItems).values(demo.lines.map((item, position) => ({ ...item, position, orderId: order!.id })));
    await db.insert(orderStatusEvents).values([
      { orderId: order!.id, status: "pending_payment" as const, createdAt: demo.placed },
      ...demo.events.map(([status, createdAt]) => ({
        orderId: order!.id,
        status: status as typeof orderStatusEvents.$inferInsert.status,
        createdAt,
      })),
    ]);
    const paidAt = demo.events.find(([status]) => status === "paid")?.[1] ?? demo.placed;
    await db.insert(payments).values({
      orderId: order!.id,
      gateway: "paystack",
      gatewayReference: `${demo.number}-demo`,
      amount: total.toFixed(2),
      status: "successful",
      paidAt,
      channel: demo.card ? "card" : "bank_transfer",
      cardBrand: demo.card ? "visa" : null,
      cardLast4: demo.card ? "4417" : null,
    });
    if (demo.fulfillmentType === "delivery") {
      await db.insert(deliveries).values({
        orderId: order!.id,
        status: demo.delivery?.status ?? "unassigned",
        riderId: demo.delivery ? riderId : null,
        pickedUpAt: demo.delivery?.pickedUpAt,
        deliveredAt: demo.delivery?.deliveredAt,
      });
    }
  }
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
