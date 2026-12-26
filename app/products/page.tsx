import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import Pagination from "@/components/Pagination";
import ProductCard from "@/components/ProductCard";
import RequirementForm from "@/components/RequirementForm";
import { getSessionUser } from "@/lib/auth";
import { COUNTRIES, findCategory } from "@/lib/catalog";
import { truncate } from "@/lib/format";
import { getCatalogFacets, listPublicProducts, type ProductListFilters } from "@/lib/products";
import {
  type Crumb,
  NOINDEX_FOLLOW_ROBOTS,
  breadcrumbLd,
  buildOpenGraph,
  buildTwitter,
  itemListLd,
  jsonLdGraph,
  ogImageUrl,
  webPageLd,
} from "@/lib/seo";
import { MAX_INQUIRY_DEALERS, site } from "@/lib/site";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const DEFAULT_DESCRIPTION =
  "Browse industrial products available for dealer quotes: CNC spares, automation parts, servo drives, PLCs, steel, heavy machinery, material handling and more.";

function buildListPath(filters: { category?: string; brand?: string; page?: number }): string {
  const search = new URLSearchParams();
  if (filters.category) search.set("category", filters.category);
  if (filters.brand) search.set("brand", filters.brand);
  if (filters.page && filters.page > 1) search.set("page", String(filters.page));
  const query = search.toString();
  return query ? `/products?${query}` : "/products";
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const sp = await searchParams;
  const q = first(sp.q).trim();
  const category = findCategory(first(sp.category));
  const brand = first(sp.brand).trim();
  const page = Math.max(1, Number(first(sp.page)) || 1);

  const title = q
    ? `Search results for “${truncate(q, 48)}”`
    : category && brand
      ? `${brand} ${category.name} products`
      : category
        ? `${category.name} products`
        : brand
          ? `${brand} products`
          : "Industrial products";
  const description = q
    ? `Products matching “${truncate(q, 60)}” available for dealer quotes on ${site.name}. Add items to your inquiry and receive quotes from up to ${MAX_INQUIRY_DEALERS} matching dealers.`
    : category
      ? `${category.description} Request dealer quotes on ${category.name} from ${site.name} — one inquiry reaches up to ${MAX_INQUIRY_DEALERS} matching dealers.`
      : brand
        ? `Browse ${brand} industrial products on ${site.name} and request dealer quotes. One inquiry reaches up to ${MAX_INQUIRY_DEALERS} matching dealers.`
        : DEFAULT_DESCRIPTION;

  const path = buildListPath({ category: category?.slug, brand, page });
  const image = {
    url: ogImageUrl({
      kind: "page",
      title: title.replace(/^Search results for /, "Search: "),
      subtitle: category?.tagline ?? (brand ? `${brand} products` : site.tagline),
    }),
    alt: `${title} — ${site.name}`,
  };
  const sharePath = q ? `/products?q=${encodeURIComponent(q)}` : path;

  return {
    title,
    description,
    ...(q ? { robots: NOINDEX_FOLLOW_ROBOTS } : { alternates: { canonical: path } }),
    openGraph: buildOpenGraph({ title, description, path: sharePath, image }),
    twitter: buildTwitter({ title, description, image }),
  };
}

const SORT_OPTIONS: { value: NonNullable<ProductListFilters["sort"]>; label: string }[] = [
  { value: "featured", label: "Featured first" },
  { value: "name-asc", label: "Name (A–Z)" },
  { value: "newest", label: "Newest first" },
  { value: "moq-asc", label: "Lowest minimum order" },
  { value: "lead-asc", label: "Shortest lead time" },
];

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const q = first(sp.q).trim();
  const category = first(sp.category);
  const brand = first(sp.brand);
  const sortRaw = first(sp.sort);
  const sort = SORT_OPTIONS.some((option) => option.value === sortRaw)
    ? (sortRaw as NonNullable<ProductListFilters["sort"]>)
    : "featured";
  const page = Math.max(1, Number(first(sp.page)) || 1);

  const [facets, result, user] = await Promise.all([
    getCatalogFacets(),
    listPublicProducts({ search: q, category, brand, sort, page, pageSize: 9 }),
    getSessionUser(),
  ]);

  const hasFilters = Boolean(q || category || brand);
  const activeCategory = facets.categories.find((item) => item.slug === category);

  const requirementParams = new URLSearchParams();
  if (q) requirementParams.set("q", q);
  if (category) requirementParams.set("category", category);
  if (brand) requirementParams.set("brand", brand);
  if (sort !== "featured") requirementParams.set("sort", sort);
  const requirementQuery = requirementParams.toString();
  const requirementNextPath = requirementQuery ? `/products?${requirementQuery}` : "/products";
  const defaultCountry =
    user && (COUNTRIES as readonly string[]).includes(user.country) ? user.country : "";

  const listPath = buildListPath({ category: activeCategory?.slug, brand, page });
  const listName = activeCategory
    ? `${activeCategory.name} products`
    : brand
      ? `${brand} products`
      : "Industrial products";
  const crumbs: Crumb[] = [
    { name: "Home", path: "/" },
    { name: "Products", path: "/products" },
  ];
  if (activeCategory) {
    crumbs.push({
      name: activeCategory.name,
      path: `/products?category=${activeCategory.slug}`,
    });
  }
  if (brand) crumbs.push({ name: brand, path: buildListPath({ category: activeCategory?.slug, brand }) });
  if (page > 1) crumbs.push({ name: `Page ${page}`, path: listPath });

  return (
    <div className="container-x py-10 sm:py-12">
      <JsonLd
        data={jsonLdGraph(
          webPageLd({
            path: listPath,
            name: listName,
            description: activeCategory?.description ?? DEFAULT_DESCRIPTION,
            type: "CollectionPage",
          }),
          breadcrumbLd(crumbs),
          ...(result.items.length > 0
            ? [
                itemListLd({
                  idPath: listPath,
                  name: listName,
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
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-soft">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span aria-hidden="true">/</span>
        {activeCategory || brand ? (
          <Link href="/products" className="hover:text-ink">Products</Link>
        ) : (
          <span className="text-ink">Products</span>
        )}
        {activeCategory && (
          <>
            <span aria-hidden="true">/</span>
            <span className="text-ink">{activeCategory.name}</span>
          </>
        )}
        {brand && (
          <>
            <span aria-hidden="true">/</span>
            <span className="text-ink">{brand}</span>
          </>
        )}
        {page > 1 && (
          <>
            <span aria-hidden="true">/</span>
            <span className="text-ink">Page {page}</span>
          </>
        )}
      </nav>
      <div className="max-w-3xl">
        <span className="kicker">Product catalog</span>
        <h1 className="display mt-3 text-[clamp(28px,3.4vw,42px)]">
          {activeCategory ? activeCategory.name : "Industrial products, quoted by dealers"}
        </h1>
        <p className="lead mt-3">
          {activeCategory
            ? activeCategory.description
            : `Add the products you need to your inquiry list and send one request. We notify up to ${MAX_INQUIRY_DEALERS} matching dealers who will quote you directly.`}
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <form method="GET" action="/products" className="card flex flex-col gap-4 p-5">
            <div>
              <label className="label" htmlFor="product-search">
                Search products
              </label>
              <input
                id="product-search"
                name="q"
                type="search"
                defaultValue={q}
                placeholder="e.g. servo motor, steel plate…"
                className="input"
              />
            </div>
            <div>
              <label className="label" htmlFor="product-category">
                Category
              </label>
              <select id="product-category" name="category" defaultValue={category} className="select">
                <option value="">All categories</option>
                {facets.categories.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.name} ({item.count})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="product-brand">
                Brand
              </label>
              <select id="product-brand" name="brand" defaultValue={brand} className="select">
                <option value="">All brands</option>
                {facets.brands.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name} ({item.count})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="product-sort">
                Sort by
              </label>
              <select id="product-sort" name="sort" defaultValue={sort} className="select">
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button type="submit" className="btn btn-primary flex-1">
                Apply filters
              </button>
              {hasFilters && (
                <Link href="/products" className="btn btn-ghost">
                  Clear
                </Link>
              )}
            </div>
          </form>

          <div className="card mt-5 p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              Browse categories
            </p>
            <ul className="mt-3 flex flex-col gap-1">
              {facets.categories.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`/products?category=${item.slug}`}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
                      category === item.slug
                        ? "bg-[#fff1e3] font-semibold text-brand-deep"
                        : "text-ink/85 hover:bg-mist"
                    }`}
                  >
                    <span>{item.name}</span>
                    <span className="text-xs text-ink-soft">{item.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <section>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">
              Showing <strong className="text-ink">{result.total}</strong>{" "}
              {result.total === 1 ? "product" : "products"}
              {q && (
                <>
                  {" "}for <strong className="text-ink">“{q}”</strong>
                </>
              )}
              {result.totalPages > 1 && (
                <span className="text-ink-soft">
                  {" "}· page {result.page} of {result.totalPages}
                </span>
              )}
            </p>
            {hasFilters && (
              <Link href="/products" className="link-ember text-sm">
                Clear all filters
              </Link>
            )}
          </div>

          {result.items.length === 0 ? (
            <div className="card mt-6 px-6 py-10 sm:px-8 sm:py-12">
              <div className="mx-auto flex max-w-2xl flex-col items-center gap-3 text-center">
                <span className="font-laila text-3xl font-bold text-brand/40">0</span>
                <h2 className="text-xl font-semibold text-ink sm:text-2xl">
                  {q ? <>No products match “{truncate(q, 60)}”</> : "No products match those filters"}
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-ink-soft">
                  Product listings change daily and dealers stock more than we publish. Try a
                  broader search — or describe what you need below and we will send your
                  requirement to matching dealers for quotes.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Link href="/products" className="btn btn-outline btn-sm">
                    Reset filters
                  </Link>
                  <Link href="/categories" className="btn btn-ghost btn-sm">
                    Browse categories
                  </Link>
                </div>
              </div>

              <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-rule bg-paper p-5 sm:p-6">
                <span className="kicker">Send a requirement instead</span>
                <h3 className="mt-2 text-lg font-semibold text-ink">
                  Can’t find it? Describe it and let dealers quote
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                  Tell us the part, material or equipment you are after and where it should be
                  delivered. One request reaches up to {MAX_INQUIRY_DEALERS} matching dealers —
                  Prime Dealers first — and their quotes arrive on your inquiry page.
                </p>
                <RequirementForm
                  user={
                    user
                      ? { name: user.name, role: user.role, company: user.company }
                      : null
                  }
                  countries={[...COUNTRIES]}
                  defaultCountry={defaultCountry}
                  nextPath={requirementNextPath}
                  query={q}
                  categorySlug={activeCategory?.slug ?? category}
                  contextKey={`${q.toLowerCase()}|${(activeCategory?.slug ?? category).toLowerCase()}|${brand.toLowerCase()}`}
                />
              </div>
            </div>
          ) : (
            <div className="mt-5 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {result.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          <Pagination
            page={result.page}
            totalPages={result.totalPages}
            basePath="/products"
            searchParams={{ q, category, brand, sort: sort === "featured" ? "" : sort }}
          />
        </section>
      </div>
    </div>
  );
}
