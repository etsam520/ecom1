import type { MetadataRoute } from "next";
import { CATALOG_CATEGORIES } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = site.url.replace(/\/$/, "");
  const now = new Date();

  let latestUpdate: Date | null = null;
  const bump = (date: Date) => {
    if (!latestUpdate || date.getTime() > latestUpdate.getTime()) latestUpdate = date;
  };
  const categoryUpdates = new Map<string, Date>();
  const bumpCategory = (slug: string, date: Date) => {
    const current = categoryUpdates.get(slug);
    if (!current || date.getTime() > current.getTime()) categoryUpdates.set(slug, date);
  };

  const productEntries: MetadataRoute.Sitemap = [];
  const dealerEntries: MetadataRoute.Sitemap = [];

  try {
    const [products, dealers] = await Promise.all([
      prisma.product.findMany({
        where: { status: "PUBLISHED" },
        select: { slug: true, categorySlug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.dealer.findMany({
        where: { isActive: true },
        select: { id: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 500,
      }),
    ]);

    for (const product of products) {
      bump(product.updatedAt);
      bumpCategory(product.categorySlug, product.updatedAt);
      productEntries.push({
        url: `${base}/products/${product.slug}`,
        lastModified: product.updatedAt,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }

    for (const dealer of dealers) {
      bump(dealer.updatedAt);
      dealerEntries.push({
        url: `${base}/dealers/${dealer.id}`,
        lastModified: dealer.updatedAt,
        changeFrequency: "weekly",
        priority: 0.5,
      });
    }
  } catch (error) {
    console.error("Sitemap data lookup failed:", error);
  }

  const contentUpdate = latestUpdate ?? now;

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: contentUpdate, changeFrequency: "daily", priority: 1 },
    { url: `${base}/products`, lastModified: contentUpdate, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/categories`, lastModified: contentUpdate, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/dealers`, lastModified: contentUpdate, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/how-it-works`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
  ];

  const categoryEntries: MetadataRoute.Sitemap = CATALOG_CATEGORIES.map((category) => ({
    url: `${base}/categories/${category.slug}`,
    lastModified: categoryUpdates.get(category.slug) ?? contentUpdate,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticEntries, ...categoryEntries, ...productEntries, ...dealerEntries];
}
