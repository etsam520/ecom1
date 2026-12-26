import type { Dealer } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  CATALOG_CATEGORIES,
  findCategory,
  normalizeTerm,
  singularize,
  termTokens,
  type CatalogCategory,
} from "@/lib/catalog";
import { parseStringList } from "@/lib/format";
import { MAX_INQUIRY_DEALERS } from "@/lib/site";

export type MatchProduct = {
  name: string;
  category: string;
  categorySlug: string;
  brand: string;
  tags: string[];
};

export type MatchedDealer = {
  dealer: Dealer;
  score: number;
  reasons: string[];
};

const GENERIC_TOKENS = new Set([
  "and",
  "the",
  "of",
  "for",
  "parts",
  "part",
  "equipment",
  "equipments",
  "industrial",
  "supplies",
  "supply",
  "products",
  "product",
  "components",
  "component",
  "materials",
  "material",
  "systems",
  "system",
  "tools",
  "tool",
]);

function phraseKey(value: string): string {
  return normalizeTerm(value)
    .split(" ")
    .filter(Boolean)
    .map(singularize)
    .join(" ");
}

function sortedKey(value: string): string {
  return phraseKey(value).split(" ").sort().join(" ");
}

function termsMatch(a: string, b: string): boolean {
  const ka = phraseKey(a);
  const kb = phraseKey(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  if (sortedKey(a) === sortedKey(b)) return true;
  const ta = termTokens(a);
  const tb = termTokens(b);
  const aCore = [...ta].filter((token) => !GENERIC_TOKENS.has(token));
  const bCore = [...tb].filter((token) => !GENERIC_TOKENS.has(token));
  if (aCore.length === 0 || bCore.length === 0) return false;
  const overlap = aCore.filter((token) => tb.has(token)).length;
  const ratio = overlap / Math.min(aCore.length, bCore.length);
  if (ratio >= 0.75 && overlap >= 1) return true;
  const overlapBoth = aCore.filter((token) => bCore.includes(token)).length;
  return (
    overlapBoth >= 2 &&
    overlapBoth / Math.max(aCore.length, bCore.length) >= 0.5
  );
}

export function scoreDealerForProducts(
  dealer: Pick<Dealer, "categories" | "brands" | "name">,
  products: MatchProduct[],
): { score: number; reasons: string[] } {
  const dealerCategories = parseStringList(dealer.categories);
  const dealerBrands = parseStringList(dealer.brands).map((brand) => brand.toLowerCase());
  const dealerTerms: string[] = [];

  for (const category of dealerCategories) {
    dealerTerms.push(category);
    const canonical = findCategory(category);
    if (canonical) {
      dealerTerms.push(canonical.name, ...canonical.tags);
    }
  }

  let score = 0;
  const reasons = new Set<string>();

  for (const product of products) {
    const canonical = findCategory(product.categorySlug) ?? findCategory(product.category);
    const productCategoryTerms = [
      product.category,
      canonical?.name ?? "",
      product.categorySlug.replace(/-/g, " "),
      ...(canonical?.tags ?? []),
    ].filter(Boolean);
    const productTags = product.tags.filter(Boolean);

    let categoryMatched = false;
    for (const term of dealerTerms) {
      for (const target of [...productCategoryTerms, ...productTags]) {
        if (termsMatch(term, target)) {
          score += 10;
          reasons.add(`Supplies ${canonical?.name ?? product.category}`);
          categoryMatched = true;
          break;
        }
      }
      if (categoryMatched) break;
    }

    if (!categoryMatched) {
      for (const term of dealerTerms) {
        for (const tag of productTags) {
          if (termsMatch(term, tag)) {
            score += 6;
            reasons.add(`Supplies ${(canonical?.name ?? product.category).toLowerCase()} lines`);
            categoryMatched = true;
            break;
          }
        }
        if (categoryMatched) break;
      }
    }

    const productBrand = phraseKey(product.brand);
    if (productBrand && dealerBrands.some((brand) => phraseKey(brand) === productBrand)) {
      score += 5;
      reasons.add(`Brand line: ${product.brand}`);
    }

    const productName = phraseKey(product.name);
    for (const brand of dealerBrands) {
      const brandKey = phraseKey(brand);
      if (brandKey.length >= 3 && productName.includes(brandKey) && brandKey !== productBrand) {
        score += 2;
        reasons.add(`Brand line: ${brand}`);
        break;
      }
    }
  }

  return { score, reasons: [...reasons] };
}

export function sortMatchedDealers(a: MatchedDealer, b: MatchedDealer): number {
  const primeA = a.dealer.tier === "PRIME" ? 1 : 0;
  const primeB = b.dealer.tier === "PRIME" ? 1 : 0;
  if (primeA !== primeB) return primeB - primeA;
  if (b.score !== a.score) return b.score - a.score;
  if (b.dealer.ratingAvg !== a.dealer.ratingAvg) return b.dealer.ratingAvg - a.dealer.ratingAvg;
  if (b.dealer.ratingCount !== a.dealer.ratingCount) return b.dealer.ratingCount - a.dealer.ratingCount;
  return a.dealer.name.localeCompare(b.dealer.name);
}

export async function matchDealersForInquiry(
  products: MatchProduct[],
  options: { limit?: number } = {},
): Promise<MatchedDealer[]> {
  const limit = Math.max(1, Math.min(20, options.limit ?? MAX_INQUIRY_DEALERS));
  const dealers = await prisma.dealer.findMany({
    where: { isActive: true },
  });

  const matched: MatchedDealer[] = [];
  for (const dealer of dealers) {
    const { score, reasons } = scoreDealerForProducts(dealer, products);
    if (score > 0) matched.push({ dealer, score, reasons });
  }

  matched.sort(sortMatchedDealers);
  return matched.slice(0, limit);
}

export async function dealersForCategory(
  categoryName: string,
  options: { limit?: number } = {},
): Promise<MatchedDealer[]> {
  const canonical = findCategory(categoryName);
  return matchDealersForInquiry(
    [
      {
        name: canonical?.name ?? categoryName,
        category: canonical?.name ?? categoryName,
        categorySlug: canonical?.slug ?? normalizeTerm(categoryName).replace(/\s+/g, "-"),
        brand: "",
        tags: canonical?.tags ?? [],
      },
    ],
    { limit: options.limit ?? 12 },
  );
}

const REQUIREMENT_STOP_TOKENS = new Set([
  ...GENERIC_TOKENS,
  "about",
  "after",
  "all",
  "also",
  "any",
  "are",
  "best",
  "buy",
  "buying",
  "can",
  "could",
  "custom",
  "customised",
  "customized",
  "deliver",
  "delivered",
  "delivery",
  "destination",
  "fast",
  "find",
  "from",
  "good",
  "have",
  "heavy",
  "high",
  "item",
  "lead",
  "like",
  "look",
  "looking",
  "lot",
  "need",
  "needed",
  "new",
  "one",
  "order",
  "our",
  "per",
  "piece",
  "pcs",
  "please",
  "price",
  "purchase",
  "qty",
  "quality",
  "quantity",
  "quote",
  "require",
  "required",
  "requirement",
  "set",
  "ship",
  "shipping",
  "supplier",
  "supply",
  "that",
  "this",
  "unit",
  "urgent",
  "urgently",
  "used",
  "want",
  "wanted",
  "with",
  "without",
  "would",
  "your",
]);

const MAX_REQUIREMENT_PRODUCT_MATCHES = 6;

function requirementTokens(value: string): Set<string> {
  return new Set(
    [...termTokens(value)].filter(
      (token) =>
        token.length >= 2 && !/^\d+$/.test(token) && !REQUIREMENT_STOP_TOKENS.has(token),
    ),
  );
}

function requirementCategoryProducts(
  text: string,
  tokens: Set<string>,
  categorySlug?: string | null,
): MatchProduct[] {
  const picked: MatchProduct[] = [];
  const seen = new Set<string>();
  const add = (category: CatalogCategory) => {
    if (seen.has(category.slug)) return;
    seen.add(category.slug);
    picked.push({
      name: category.name,
      category: category.name,
      categorySlug: category.slug,
      brand: "",
      tags: category.tags,
    });
  };

  const explicit = findCategory(categorySlug);
  if (explicit) add(explicit);
  if (tokens.size === 0) return picked;

  const padded = ` ${normalizeTerm(text)} `;
  for (const category of CATALOG_CATEGORIES) {
    if (seen.has(category.slug)) continue;
    const hit = [category.name, ...category.tags].some((phrase) => {
      const normalized = normalizeTerm(phrase);
      if (normalized.includes(" ") && normalized.length >= 4) {
        if (padded.includes(` ${normalized} `)) return true;
      }
      const phraseTokens = [...requirementTokens(phrase)];
      if (phraseTokens.length === 0) return false;
      const matched = phraseTokens.filter((token) => tokens.has(token)).length;
      if (matched === phraseTokens.length) return true;
      return phraseTokens.length >= 2 && matched / phraseTokens.length >= 0.5;
    });
    if (hit) add(category);
  }
  return picked;
}

async function requirementProductMatches(tokens: Set<string>): Promise<MatchProduct[]> {
  if (tokens.size === 0) return [];
  const products = await prisma.product.findMany({
    where: { status: "PUBLISHED" },
    select: {
      name: true,
      category: true,
      categorySlug: true,
      brand: true,
      tags: true,
      featured: true,
    },
  });

  const scored: { product: MatchProduct; score: number; featured: boolean }[] = [];
  for (const product of products) {
    const nameTokens = termTokens(product.name);
    const brandTokens = termTokens(product.brand);
    const tags = parseStringList(product.tags);
    const tagTokens = new Set(tags.flatMap((tag) => [...requirementTokens(tag)]));
    let score = 0;
    for (const token of tokens) {
      if (brandTokens.has(token)) score += 2;
      else if (nameTokens.has(token) || tagTokens.has(token)) score += 1;
    }
    if (score > 0) {
      scored.push({
        product: {
          name: product.name,
          category: product.category,
          categorySlug: product.categorySlug,
          brand: product.brand,
          tags,
        },
        score,
        featured: product.featured,
      });
    }
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      Number(b.featured) - Number(a.featured) ||
      a.product.name.localeCompare(b.product.name),
  );
  return scored.slice(0, MAX_REQUIREMENT_PRODUCT_MATCHES).map((entry) => entry.product);
}

export type RequirementMatchInput = {
  description: string;
  categorySlug?: string | null;
  query?: string | null;
};

export async function matchDealersForRequirement(
  input: RequirementMatchInput,
  options: { limit?: number } = {},
): Promise<MatchedDealer[]> {
  const limit = Math.max(1, Math.min(20, options.limit ?? MAX_INQUIRY_DEALERS));
  const text = `${input.query ?? ""} ${input.description}`;
  const tokens = requirementTokens(text);
  const matchProducts = [
    ...requirementCategoryProducts(text, tokens, input.categorySlug),
    ...(await requirementProductMatches(tokens)),
  ];

  const dealers = await prisma.dealer.findMany({ where: { isActive: true } });
  if (matchProducts.length > 0) {
    const matched: MatchedDealer[] = [];
    for (const dealer of dealers) {
      const { score, reasons } = scoreDealerForProducts(dealer, matchProducts);
      if (score > 0) matched.push({ dealer, score, reasons });
    }
    if (matched.length > 0) {
      matched.sort(sortMatchedDealers);
      return matched.slice(0, limit);
    }
  }

  const empty = (dealer: Dealer): MatchedDealer => ({ dealer, score: 0, reasons: [] });
  return [...dealers]
    .sort((a, b) => sortMatchedDealers(empty(a), empty(b)))
    .slice(0, limit)
    .map((dealer) => ({
      dealer,
      score: 0,
      reasons: [
        dealer.tier === "PRIME"
          ? "Prime Dealer — invited to review new requirements"
          : "Listed supplier — invited to review this requirement",
      ],
    }));
}
