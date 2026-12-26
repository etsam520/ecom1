import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CategoryArt from "@/components/CategoryArt";
import DealerCard from "@/components/DealerCard";
import JsonLd from "@/components/JsonLd";
import Pagination from "@/components/Pagination";
import ProductCard from "@/components/ProductCard";
import { findCategory } from "@/lib/catalog";
import { toPublicDealer } from "@/lib/dealers";
import { dealersForCategory } from "@/lib/matching";
import { listPublicProducts } from "@/lib/products";
import {
  NOINDEX_ROBOTS,
  breadcrumbLd,
  buildOpenGraph,
  buildTwitter,
  itemListLd,
  jsonLdGraph,
  ogImageUrl,
  webPageLd,
} from "@/lib/seo";
import { MAX_INQUIRY_DEALERS, site } from "@/lib/site";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const dynamic = "force-dynamic";

function pageFromSearch(sp: Record<string, string | string[] | undefined>): number {
  const raw = Array.isArray(sp.page) ? sp.page[0] : sp.page;
  return Math.max(1, Number(raw) || 1);
}

function categoryPath(slug: string, page: number): string {
  return page > 1 ? `/categories/${slug}?page=${page}` : `/categories/${slug}`;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = findCategory(slug);
  if (!category) return { title: "Category not found", robots: NOINDEX_ROBOTS };
  const page = pageFromSearch(await searchParams);
  const path = categoryPath(category.slug, page);
  const title = page > 1 ? `${category.name} products — page ${page}` : `${category.name} products`;
  const image = {
    url: ogImageUrl({ kind: "category", title: category.name, subtitle: category.tagline }),
    alt: `${category.name} — ${category.tagline} on ${site.name}`,
  };
  return {
    title,
    description: category.description,
    alternates: { canonical: path },
    openGraph: buildOpenGraph({ title, description: category.description, path, image }),
    twitter: buildTwitter({ title, description: category.description, image }),
  };
}

export default async function CategoryDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const category = findCategory(slug);
  if (!category) notFound();

  const page = pageFromSearch(await searchParams);
  const path = categoryPath(category.slug, page);

  const [result, matched] = await Promise.all([
    listPublicProducts({ category: category.slug, page, pageSize: 12, sort: "featured" }),
    dealersForCategory(category.slug, { limit: 6 }),
  ]);
  const dealers = matched.map((match) => toPublicDealer(match.dealer));

  return (
    <div>
      <JsonLd
        data={jsonLdGraph(
          webPageLd({
            path,
            name: `${category.name} products`,
            description: category.description,
            type: "CollectionPage",
          }),
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Categories", path: "/categories" },
            { name: category.name, path: categoryPath(category.slug, page) },
          ]),
          ...(result.items.length > 0
            ? [
                itemListLd({
                  idPath: path,
                  name: `${category.name} products`,
                  totalItems: result.total,
                  items: result.items.map((product) => ({
                    name: product.name,
                    path: `/products/${product.slug}`,
                  })),
                }),
              ]
            : []),
        )}
      />
      <section className="relative overflow-hidden border-b border-rule bg-ink text-white">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-50 blur-3xl"
          style={{ background: "radial-gradient(circle, rgba(236,116,10,0.6), transparent 70%)" }}
          aria-hidden="true"
        />
        <div className="container-x relative grid items-center gap-8 py-10 sm:py-14 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-white/60">
              <Link href="/" className="hover:text-white">Home</Link>
              <span aria-hidden="true">/</span>
              <Link href="/categories" className="hover:text-white">Categories</Link>
              <span aria-hidden="true">/</span>
              <span className="text-white/90">{category.name}</span>
            </nav>
            <span className="kicker mt-4 !text-brand-soft">{category.tagline}</span>
            <h1 className="display mt-3 text-[clamp(28px,3.8vw,46px)] !text-white">{category.name}</h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/75">{category.description}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href={`/products?category=${category.slug}`} className="btn btn-primary">
                Filter in product catalog
              </Link>
              <Link
                href={`/dealers?category=${category.slug}`}
                className="btn border border-white/25 bg-white/5 text-white hover:bg-white/10"
              >
                Dealers in this category
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/70">
              <span>
                <strong className="text-white">{result.total}</strong>{" "}
                {result.total === 1 ? "product" : "products"}
              </span>
              <span>
                <strong className="text-white">{dealers.length}+</strong> matching dealers
              </span>
              <span>
                Up to <strong className="text-white">{MAX_INQUIRY_DEALERS}</strong> dealers notified per inquiry
              </span>
            </div>
          </div>
          <CategoryArt art={category.art} className="hidden h-56 rounded-2xl border border-white/10 shadow-2xl lg:block" />
        </div>
      </section>

      <div className="container-x py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="kicker">Products</span>
            <h2 className="display mt-2 text-[clamp(24px,2.6vw,34px)]">
              {category.name} ready for inquiry
            </h2>
          </div>
          <Link href={`/products?category=${category.slug}`} className="btn btn-outline btn-sm">
            All {category.name} products →
          </Link>
        </div>

        {result.items.length === 0 ? (
          <div className="card mt-6 flex flex-col items-center gap-3 px-6 py-14 text-center">
            <h3 className="text-lg font-semibold text-ink">No products listed in this category yet</h3>
            <p className="max-w-md text-sm text-ink-soft">
              Our catalog team is adding products here. In the meantime, browse other categories or
              contact us with your requirement.
            </p>
            <Link href="/categories" className="btn btn-primary mt-1">
              Browse other categories
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {result.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        <Pagination
          page={result.page}
          totalPages={result.totalPages}
          basePath={`/categories/${category.slug}`}
        />

        {dealers.length > 0 && (
          <section className="mt-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="kicker">Who quotes you</span>
                <h2 className="display mt-2 text-[clamp(24px,2.6vw,34px)]">
                  Dealers supplying {category.name}
                </h2>
                <p className="lead mt-2 max-w-2xl">
                  Send an inquiry with any product from this category and these dealers can quote
                  you. Prime Dealers are notified first.
                </p>
              </div>
              <Link href={`/dealers?category=${category.slug}`} className="btn btn-outline btn-sm">
                Full dealer list
              </Link>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {dealers.map((dealer) => (
                <DealerCard key={dealer.id} dealer={dealer} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
