import AddToInquiry from "@/components/AddToInquiry";
import ProductMedia from "@/components/ProductMedia";
import { formatNumber, truncate } from "@/lib/format";
import type { Product } from "@prisma/client";
import Link from "next/link";

export default function ProductCard({ product }: { product: Product }) {
  return (
    <article className="card group flex flex-col overflow-hidden transition-shadow duration-200 hover:shadow-[0_18px_40px_-24px_rgba(23,34,46,0.35)]">
      <Link href={`/products/${product.slug}`} className="block overflow-hidden" aria-label={product.name}>
        <ProductMedia
          product={product}
          className="h-44 w-full transition-transform duration-500 group-hover:scale-[1.04]"
        />
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/categories/${product.categorySlug}`}
            className="badge badge-slate transition-colors hover:border-brand-soft hover:text-brand-deep"
          >
            {product.category}
          </Link>
          {product.featured && <span className="badge badge-ember">Featured</span>}
        </div>
        <div>
          <Link href={`/products/${product.slug}`} className="block">
            <h3 className="text-[17px] font-semibold leading-snug text-ink transition-colors group-hover:text-brand-deep">
              {product.name}
            </h3>
          </Link>
          {product.brand && (
            <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              {product.brand}
            </p>
          )}
        </div>
        <p className="line-clamp-2 text-sm leading-relaxed text-ink-soft">
          {product.shortDescription || truncate(product.description, 130)}
        </p>
        <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-rule pt-3 text-xs">
          <div>
            <dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">Min. order</dt>
            <dd className="mt-0.5 text-[13px] font-semibold text-ink">
              {formatNumber(product.moq)} {product.unit}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">Lead time</dt>
            <dd className="mt-0.5 text-[13px] font-semibold text-ink">
              {product.leadTimeDays === 0 ? "Ready to ship" : `${product.leadTimeDays} days`}
            </dd>
          </div>
        </dl>
        <div className="flex items-center gap-2 pt-1">
          <AddToInquiry
            className="flex-1"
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
          <Link href={`/products/${product.slug}`} className="btn btn-outline btn-sm">
            Details
          </Link>
        </div>
      </div>
    </article>
  );
}
