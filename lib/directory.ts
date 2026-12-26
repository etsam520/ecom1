import { parseStringList } from "@/lib/format";
import { toPublicDealer, type PublicDealer } from "@/lib/dealers";
import { findCategory } from "@/lib/catalog";
import { scoreDealerForProducts } from "@/lib/matching";
import { prisma } from "@/lib/prisma";
import { ensureFreshDealerSync } from "@/lib/sync";

export type DealerDirectoryFilters = {
  q?: string;
  category?: string;
  tier?: "prime" | "all";
};

export type DealerDirectoryResult = {
  dealers: PublicDealer[];
  total: number;
  primeCount: number;
  activeTotal: number;
  categoryName: string | null;
};

export async function listDirectoryDealers(
  filters: DealerDirectoryFilters = {},
): Promise<DealerDirectoryResult> {
  const rows = await prisma.dealer.findMany({ where: { isActive: true } });
  const category = findCategory(filters.category);
  const tokens = (filters.q ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const filtered = rows.filter((row) => {
    if (category) {
      const score = scoreDealerForProducts(row, [
        {
          name: category.name,
          category: category.name,
          categorySlug: category.slug,
          brand: "",
          tags: category.tags,
        },
      ]).score;
      if (score <= 0) return false;
    }
    if (tokens.length === 0) return true;
    const haystack = [
      row.name,
      row.companyName,
      row.description,
      row.address,
      ...parseStringList(row.brands),
      ...parseStringList(row.categories),
      ...parseStringList(row.highlights),
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });

  const sorted = filtered.sort((a, b) => {
    const primeA = a.tier === "PRIME" ? 1 : 0;
    const primeB = b.tier === "PRIME" ? 1 : 0;
    if (primeA !== primeB) return primeB - primeA;
    if (b.ratingAvg !== a.ratingAvg) return b.ratingAvg - a.ratingAvg;
    if (b.ratingCount !== a.ratingCount) return b.ratingCount - a.ratingCount;
    return a.name.localeCompare(b.name);
  });

  const dealers = sorted.map(toPublicDealer);
  return {
    dealers,
    total: dealers.length,
    primeCount: dealers.filter((dealer) => dealer.isPrime).length,
    activeTotal: rows.length,
    categoryName: category?.name ?? null,
  };
}

export async function getPlatformStats() {
  const [products, activeDealers, primeDealers, reviews, inquiries, quotes] = await Promise.all([
    prisma.product.count({ where: { status: "PUBLISHED" } }),
    prisma.dealer.count({ where: { isActive: true } }),
    prisma.dealer.count({ where: { isActive: true, tier: "PRIME" } }),
    prisma.dealerReview.count(),
    prisma.inquiry.count(),
    prisma.quote.count({ where: { status: { in: ["SUBMITTED", "ACCEPTED"] } } }),
  ]);
  return { products, activeDealers, primeDealers, reviews, inquiries, quotes };
}

export async function getPublicDealerById(id: string): Promise<{ dealer: PublicDealer; raw: {
  id: string;
  name: string;
  logoUrl: string;
  description: string;
  categories: string[];
  brands: string[];
  tier: string;
  source: string;
  website: string;
  email: string;
} } | null> {
  const row = await prisma.dealer.findFirst({ where: { id, isActive: true } });
  if (!row) return null;
  return {
    dealer: toPublicDealer(row),
    raw: {
      id: row.id,
      name: row.name,
      logoUrl: row.logoUrl,
      description: row.description,
      categories: parseStringList(row.categories),
      brands: parseStringList(row.brands),
      tier: row.tier,
      source: row.source,
      website: row.website,
      email: row.email,
    },
  };
}

export async function refreshDirectoryIfStale(): Promise<void> {
  await ensureFreshDealerSync();
}
