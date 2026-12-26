import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import {
  DEMO_BUYER,
  DEMO_DEALERS,
  DEMO_DEALER_LOGIN_EMAIL,
  DEMO_PRODUCTS,
  DEMO_REVIEWS,
} from "../lib/demo-data";
import { createProduct, updateProduct } from "../lib/products";
import { syncDealers } from "../lib/sync";

const prisma = new PrismaClient();

const DEFAULT_VISIBILITY = {
  companyName: true,
  supplyRange: true,
  logoUrl: true,
  coverImageUrl: true,
  description: true,
  brands: true,
  categories: true,
  highlights: true,
  contactName: true,
  contactRole: true,
  email: true,
  phone: true,
  website: true,
  address: true,
};

async function seedAdmin() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error("ADMIN_PASSWORD is required to seed the admin user.");
  const email = (process.env.ADMIN_EMAIL || "admin@firmexpo.com").trim().toLowerCase();
  const name = process.env.ADMIN_NAME?.trim() || "FirmExpo Administrator";
  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role: "ADMIN", isActive: true },
    create: { email, name, passwordHash, role: "ADMIN", isActive: true },
  });
  console.log(`• Admin account ready: ${admin.email}`);
  return admin;
}

async function seedProducts() {
  let created = 0;
  let updated = 0;
  for (const product of DEMO_PRODUCTS) {
    const slug = product.slug as string;
    const existing = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
    if (existing) {
      await updateProduct(existing.id, product);
      updated += 1;
    } else {
      await createProduct(product);
      created += 1;
    }
  }
  console.log(`• Products: ${created} created, ${updated} updated (${DEMO_PRODUCTS.length} total in seed catalog)`);
}

async function seedDemoDealers(): Promise<Map<string, string>> {
  const dealerIdByKey = new Map<string, string>();
  let created = 0;
  let updated = 0;

  for (const dealer of DEMO_DEALERS) {
    const sourceId = `demo:${dealer.key}`;
    const shared = {
      name: dealer.name,
      companyName: dealer.companyName,
      contactName: dealer.contactName,
      contactRole: dealer.contactRole,
      email: dealer.email,
      phone: dealer.phone,
      website: dealer.website,
      address: dealer.address,
      description: dealer.description,
      brands: dealer.brands,
      categories: dealer.categories,
      highlights: dealer.highlights,
      logoUrl: "",
      coverImageUrl: "",
      supplyRange: dealer.supplyRange,
      supplyRegions: dealer.supplyRegions,
      visibility: DEFAULT_VISIBILITY,
      sourceStatus: "PUBLIC",
      isActive: true,
    };

    const existing = await prisma.dealer.findUnique({ where: { sourceId }, select: { id: true, tier: true, primeSince: true } });
    if (existing) {
      await prisma.dealer.update({ where: { sourceId }, data: shared });
      dealerIdByKey.set(dealer.key, existing.id);
      updated += 1;
    } else {
      const row = await prisma.dealer.create({
        data: {
          ...shared,
          source: "DEMO",
          sourceId,
          tier: dealer.tier,
          primeSince: dealer.tier === "PRIME" ? new Date() : null,
        },
      });
      dealerIdByKey.set(dealer.key, row.id);
      created += 1;
    }
  }
  console.log(`• Demo dealers: ${created} created, ${updated} updated`);
  return dealerIdByKey;
}

async function seedReviews(dealerIdByKey: Map<string, string>) {
  const hash = await bcrypt.hash(`review-${Date.now()}-${Math.random()}`, 12);
  const buyerIds = new Map<string, string>();
  const touchedDealerIds = new Set<string>();

  for (const review of DEMO_REVIEWS) {
    const dealerId = dealerIdByKey.get(review.dealerKey);
    if (!dealerId) continue;
    const email = review.buyer.email.toLowerCase();
    let buyerId = buyerIds.get(email);
    if (!buyerId) {
      const buyer = await prisma.user.upsert({
        where: { email },
        update: { name: review.buyer.name, company: review.buyer.company, country: review.buyer.country },
        create: {
          email,
          name: review.buyer.name,
          passwordHash: hash,
          role: "BUYER",
          company: review.buyer.company,
          country: review.buyer.country,
          isActive: true,
        },
      });
      buyerId = buyer.id;
      buyerIds.set(email, buyerId);
    }
    const createdAt = new Date(Date.now() - review.daysAgo * 24 * 60 * 60 * 1000);
    await prisma.dealerReview.upsert({
      where: { id: review.id },
      update: {
        dealerId,
        buyerId,
        rating: review.rating,
        title: review.title,
        comment: review.comment,
        createdAt,
      },
      create: {
        id: review.id,
        dealerId,
        buyerId,
        inquiryId: null,
        rating: review.rating,
        title: review.title,
        comment: review.comment,
        createdAt,
      },
    });
    touchedDealerIds.add(dealerId);
  }

  for (const dealerId of touchedDealerIds) {
    const aggregate = await prisma.dealerReview.aggregate({
      where: { dealerId },
      _avg: { rating: true },
      _count: { rating: true },
    });
    await prisma.dealer.update({
      where: { id: dealerId },
      data: {
        ratingAvg: Math.round((aggregate._avg.rating ?? 0) * 100) / 100,
        ratingCount: aggregate._count.rating,
      },
    });
  }
  console.log(`• Dealer reviews: ${DEMO_REVIEWS.length} sample reviews across ${touchedDealerIds.size} dealers`);
}

async function seedBuyer() {
  const password = process.env.DEMO_BUYER_PASSWORD || "Buyer@1234";
  const email = (process.env.DEMO_BUYER_EMAIL || DEMO_BUYER.email).trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);
  const buyer = await prisma.user.upsert({
    where: { email },
    update: {
      name: DEMO_BUYER.name,
      company: DEMO_BUYER.company,
      phone: DEMO_BUYER.phone,
      country: DEMO_BUYER.country,
      passwordHash,
      role: "BUYER",
      isActive: true,
    },
    create: {
      email,
      name: DEMO_BUYER.name,
      company: DEMO_BUYER.company,
      phone: DEMO_BUYER.phone,
      country: DEMO_BUYER.country,
      passwordHash,
      role: "BUYER",
      isActive: true,
    },
  });
  console.log(`• Demo buyer ready: ${buyer.email} / ${password}`);
  return buyer;
}

async function seedDemoDealerLogin(dealerIdByKey: Map<string, string>) {
  const dealerId = dealerIdByKey.get("northbridge");
  if (!dealerId) return;
  const password = process.env.DEMO_DEALER_PASSWORD || "Dealer@1234";
  const email = DEMO_DEALER_LOGIN_EMAIL.toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);
  const dealer = await prisma.dealer.findUnique({ where: { id: dealerId } });
  if (!dealer) return;
  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role: "DEALER", dealerId, isActive: true, company: dealer.companyName, phone: dealer.phone },
    create: {
      email,
      name: dealer.contactName || dealer.name,
      passwordHash,
      role: "DEALER",
      company: dealer.companyName,
      phone: dealer.phone,
      dealerId,
    },
  });
  console.log(`• Demo dealer login ready: ${user.email} / ${password} (${dealer.name})`);
}

async function main() {
  console.log("Seeding FirmExpo Ecom database...");
  await seedAdmin();
  await seedProducts();

  if (process.env.SEED_DEMO_DATA !== "false") {
    const dealerIdByKey = await seedDemoDealers();
    await seedReviews(dealerIdByKey);
    await seedBuyer();
    await seedDemoDealerLogin(dealerIdByKey);
  } else {
    console.log("• SEED_DEMO_DATA=false — skipped demo dealers, reviews and demo accounts.");
  }

  const sync = await syncDealers({ triggeredBy: "seed" });
  console.log(`• FirmExpo dealer sync: ${sync.status} — ${sync.message}`);
  if (sync.status !== "SUCCESS") {
    console.warn("  (Sync failed. The app still runs with locally seeded dealers; check SOURCE_DATABASE_URL.)");
  }

  const counts = await Promise.all([
    prisma.product.count(),
    prisma.dealer.count({ where: { isActive: true } }),
    prisma.dealer.count({ where: { isActive: true, tier: "PRIME" } }),
    prisma.user.count(),
  ]);
  console.log(
    `Done. Products: ${counts[0]} · Active dealers: ${counts[1]} (Prime: ${counts[2]}) · Users: ${counts[3]}`,
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
