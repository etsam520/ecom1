import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AddToInquiry from "@/components/AddToInquiry";
import DealerCard from "@/components/DealerCard";
import JsonLd from "@/components/JsonLd";
import ProductCard from "@/components/ProductCard";
import ProductMedia from "@/components/ProductMedia";
import { findCategory } from "@/lib/catalog";
import { toPublicDealer } from "@/lib/dealers";
import { formatNumber, truncate } from "@/lib/format";
import { dealersForCategory } from "@/lib/matching";
import {
  getProductBySlug,
  getRelatedProducts,
  productSpecs,
  productTags,
} from "@/lib/products";
import {
  NOINDEX_ROBOTS,
  breadcrumbLd,
  buildOpenGraph,
  buildTwitter,
  jsonLdGraph,
  ogImageUrl,
  productLd,
} from "@/lib/seo";
import { MAX_INQUIRY_DEALERS, site } from "@/lib/site";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product || product.status !== "PUBLISHED") {
    return { title: "Product not found", robots: NOINDEX_ROBOTS };
  }
  const description =
    product.shortDescription?.trim() ||
    `${product.name}${product.brand ? ` by ${product.brand}` : ""} — request dealer quotes on ${site.name}.`;
  const path = `/products/${product.slug}`;
  const image = {
    url: ogImageUrl({
      kind: "product",
      title: product.name,
      subtitle: [product.brand, product.category].filter(Boolean).join(" · "),
    }),
    alt: `${product.name} — request dealer quotes on ${site.name}`,
  };
  return {
    title: product.name,
    description,
    alternates: { canonical: path },
    openGraph: buildOpenGraph({ title: product.name, description, path, image }),
    twitter: buildTwitter({ title: product.name, description, image }),
  };
}

export default async function ProductDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product || product.status !== "PUBLISHED") notFound();

  const category = findCategory(product.categorySlug);
  const [related, matchedDealers] = await Promise.all([
    getRelatedProducts(product.categorySlug, product.id, 4),
    dealersForCategory(product.categorySlug, { limit: 6 }),
  ]);
  const dealers = matchedDealers.map((match) => toPublicDealer(match.dealer));
  const specs = productSpecs(product);
  const tags = productTags(product);
  const paragraphs = product.description
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const productPath = `/products/${product.slug}`;

  return (
    <div className="container-x py-8 sm:py-10">
      <JsonLd
        data={jsonLdGraph(
          productLd({
            name: product.name,
            slug: product.slug,
            description: product.description,
            shortDescription: product.shortDescription,
            brand: product.brand,
            categoryName: product.category,
            imageUrl: product.imageUrl,
            specs,
            tags,
            sku: product.slug,
          }),
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Products", path: "/products" },
            { name: product.category, path: `/categories/${product.categorySlug}` },
            { name: product.name, path: productPath },
          ]),
        )}
      />
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-soft">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href="/products" className="hover:text-ink">Products</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/categories/${product.categorySlug}`} className="hover:text-ink">
          {product.category}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink">{truncate(product.name, 48)}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="flex flex-col gap-5">
          <ProductMedia
            product={product}
            className="aspect-[16/11] w-full overflow-hidden rounded-2xl border border-rule shadow-sm"
          />
          <div className="grid grid-cols-3 gap-3">
            <div className="card p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">Min. order</p>
              <p className="mt-1 text-[15px] font-semibold text-ink">
                {formatNumber(product.moq)} {product.unit}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">Typical lead time</p>
              <p className="mt-1 text-[15px] font-semibold text-ink">
                {product.leadTimeDays === 0 ? "Ready to ship" : `${product.leadTimeDays} days`}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">Dealers matched</p>
              <p className="mt-1 text-[15px] font-semibold text-ink">Up to {MAX_INQUIRY_DEALERS}</p>
            </div>
          </div>

          <div className="alert alert-info">
            <strong>How buying works:</strong> there is no checkout on FirmExpo Ecom. Add this
            product to your inquiry list, send one request, and matching dealers will quote you
            with pricing, lead time and terms. You choose the deal.
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/categories/${product.categorySlug}`} className="badge badge-ember">
              {product.category}
            </Link>
            {product.featured && <span className="badge badge-prime">Featured line</span>}
            <Link href={`/categories/${product.categorySlug}`} className="badge badge-slate normal-case tracking-normal">
              {category?.tagline ?? "Industrial supply"}
            </Link>
          </div>
          <h1 className="display mt-4 text-[clamp(28px,3.4vw,42px)]">{product.name}</h1>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Brand / maker</dt>
              <dd className="mt-0.5 font-semibold text-ink">{product.brand || "Not specified"}</dd>
            </div>
            <div>
              <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Pricing</dt>
              <dd className="mt-0.5 font-semibold text-ink">Quoted by dealers</dd>
            </div>
          </dl>
          {product.shortDescription && (
            <p className="lead mt-5">{product.shortDescription}</p>
          )}

          <div className="card mt-6 flex flex-col gap-3 p-5">
            <AddToInquiry
              withQuantity
              size="lg"
              product={{
                productId: product.id,
                slug: product.slug,
                name: product.name,
                category: product.category,
                categorySlug: product.categorySlug,
                brand: product.brand,
                unit: product.unit,
                moq: product.moq,
                leadTimeDays: product.leadTimeDays,
              }}
            />
            <p className="text-center text-xs text-ink-soft">
              Free for buyers · No payment taken online · You can review your list before sending
            </p>
          </div>

          <section className="mt-8">
            <h2 className="text-xl font-semibold text-ink">Product details</h2>
            <div className="prose-copy mt-3">
              {paragraphs.map((paragraph, index) => (
                <p key={index} className="whitespace-pre-line">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>

          {specs.length > 0 && (
            <section className="mt-8">
              <h2 className="text-xl font-semibold text-ink">Specifications</h2>
              <div className="table-wrap mt-3">
                <table className="data-table">
                  <tbody>
                    {specs.map(([key, value]) => (
                      <tr key={key}>
                        <th scope="row" className="!w-[38%] !bg-mist !normal-case !tracking-normal !text-[12.5px] !text-ink">
                          {key}
                        </th>
                        <td>{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tags.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-[0.1em] text-ink-soft">Related terms</span>
              {tags.map((tag) => (
                <Link
                  key={tag}
                  href={`/products?q=${encodeURIComponent(tag)}`}
                  className="badge badge-slate normal-case tracking-normal hover:border-brand-soft hover:text-brand-deep"
                >
                  {tag}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {dealers.length > 0 && (
        <section className="mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="kicker">Dealers for this category</span>
              <h2 className="display mt-3 text-[clamp(24px,2.6vw,34px)]">
                Dealers who can quote this product
              </h2>
              <p className="lead mt-2">
                When you send an inquiry containing this product, matching dealers from{" "}
                {category?.name ?? product.category} are notified — Prime Dealers first.
              </p>
            </div>
            <Link href={`/dealers?category=${product.categorySlug}`} className="btn btn-outline">
              See all dealers
            </Link>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {dealers.map((dealer) => (
              <DealerCard key={dealer.id} dealer={dealer} />
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="kicker">More in {product.category}</span>
              <h2 className="display mt-3 text-[clamp(24px,2.6vw,34px)]">Related products</h2>
            </div>
            <Link href={`/categories/${product.categorySlug}`} className="btn btn-outline">
              Browse category
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
