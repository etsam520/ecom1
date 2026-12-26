import type { Metadata } from "next";
import Link from "next/link";
import CategoryArt from "@/components/CategoryArt";
import Pagination from "@/components/Pagination";
import StatusPill from "@/components/StatusPill";
import DeleteProductButton from "@/components/admin/DeleteProductButton";
import { CATALOG_CATEGORIES, categoryArt } from "@/lib/catalog";
import { formatDate, formatNumber, parseStringList } from "@/lib/format";
import { listAllProducts } from "@/lib/products";

export const metadata: Metadata = {
  title: "Manage products",
};

const PAGE_SIZE = 12;

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminProductsPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const statusFilter = sp.status === "published" || sp.status === "draft" ? sp.status : "all";
  const categoryFilter = typeof sp.category === "string" ? sp.category : "";
  const savedSlug = typeof sp.saved === "string" ? sp.saved : "";
  const rawPage = typeof sp.page === "string" ? Number(sp.page) : 1;
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const products = await listAllProducts();

  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = products.filter((product) => {
    if (statusFilter === "published" && product.status !== "PUBLISHED") return false;
    if (statusFilter === "draft" && product.status !== "DRAFT") return false;
    if (categoryFilter && product.categorySlug !== categoryFilter) return false;
    if (tokens.length === 0) return true;
    const haystack = [
      product.name,
      product.slug,
      product.brand,
      product.category,
      ...parseStringList(product.tags),
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasFilters = Boolean(q) || statusFilter !== "all" || Boolean(categoryFilter);

  const publishedCount = products.filter((product) => product.status === "PUBLISHED").length;
  const draftCount = products.length - publishedCount;
  const featuredCount = products.filter((product) => product.featured).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="kicker">Admin console</span>
          <h1 className="display mt-3 text-[clamp(26px,3vw,36px)]">Products</h1>
          <p className="lead mt-2">
            {products.length} products · {publishedCount} published · {draftCount} draft ·{" "}
            {featuredCount} featured.
          </p>
        </div>
        <Link href="/admin/products/new" className="btn btn-primary">
          + New product
        </Link>
      </div>

      {savedSlug && (
        <div className="alert alert-success mt-6">
          <strong>Product saved.</strong>{" "}
          <Link href={`/products/${savedSlug}`} className="font-semibold underline">
            View the public page for {savedSlug} →
          </Link>
        </div>
      )}

      <form method="get" action="/admin/products" className="card mt-6 flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[220px] flex-1">
          <label className="label" htmlFor="product-search">
            Search
          </label>
          <input
            id="product-search"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Name, slug, brand, tag…"
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="product-category-filter">
            Category
          </label>
          <select
            id="product-category-filter"
            name="category"
            defaultValue={categoryFilter}
            className="select"
          >
            <option value="">All categories</option>
            {CATALOG_CATEGORIES.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="product-status-filter">
            Status
          </label>
          <select id="product-status-filter" name="status" defaultValue={statusFilter} className="select">
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>
        <button type="submit" className="btn btn-dark btn-sm">
          Apply filters
        </button>
        {hasFilters && (
          <Link href="/admin/products" className="btn btn-ghost btn-sm">
            Reset
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <div className="card mt-6 px-6 py-14 text-center">
          <h2 className="text-lg font-semibold text-ink">
            {hasFilters ? "No products match those filters" : "No products yet"}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            {hasFilters
              ? "Try a different search or reset the filters."
              : "Add your first product so buyers can request quotes for it."}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {hasFilters ? (
              <Link href="/admin/products" className="btn btn-outline btn-sm">
                Reset filters
              </Link>
            ) : (
              <Link href="/admin/products/new" className="btn btn-primary btn-sm">
                + New product
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="card mt-6 overflow-hidden">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Ordering</th>
                  <th className="text-right">Inquiries</th>
                  <th>Updated</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <CategoryArt
                          art={categoryArt(product.categorySlug)}
                          className="h-11 w-16 shrink-0 rounded-lg"
                        />
                        <div className="min-w-0">
                          <Link
                            href={`/admin/products/${product.id}`}
                            className="font-semibold text-ink hover:text-brand-deep"
                          >
                            {product.name}
                          </Link>
                          <p className="mt-0.5 font-mono text-[11px] text-ink-soft">
                            /{product.slug}
                          </p>
                          {product.brand && (
                            <p className="mt-0.5 text-xs text-ink-soft">{product.brand}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="text-xs">{product.category}</td>
                    <td>
                      <div className="flex flex-col items-start gap-1.5">
                        <StatusPill status={product.status} />
                        {product.featured && <span className="badge badge-ember">Featured</span>}
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-xs">
                      <p>
                        MOQ {formatNumber(product.moq)} {product.unit}
                      </p>
                      <p className="mt-0.5 text-ink-soft">{product.leadTimeDays}-day lead time</p>
                    </td>
                    <td className="text-right text-xs font-semibold text-ink">
                      {product._count.inquiryItems}
                    </td>
                    <td className="whitespace-nowrap text-xs text-ink-soft">
                      {formatDate(product.updatedAt)}
                    </td>
                    <td>
                      <div className="flex flex-col items-stretch gap-1.5 sm:items-end">
                        <Link
                          href={`/admin/products/${product.id}`}
                          className="btn btn-outline btn-sm"
                        >
                          Edit
                        </Link>
                        <DeleteProductButton productId={product.id} productName={product.name} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-rule px-4 py-3 text-xs text-ink-soft">
            Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
            {filtered.length} products
          </div>
        </div>
      )}

      <Pagination
        page={safePage}
        totalPages={totalPages}
        basePath="/admin/products"
        searchParams={{
          q: q || undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          category: categoryFilter || undefined,
        }}
      />
    </div>
  );
}
