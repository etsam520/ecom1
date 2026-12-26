import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import StatusPill from "@/components/StatusPill";
import DeleteProductButton from "@/components/admin/DeleteProductButton";
import ProductForm, { type ProductFormInitial } from "@/components/admin/ProductForm";
import { formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { getProductById, productTags, specsToText } from "@/lib/products";

export const metadata: Metadata = {
  title: "Edit product",
};

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditProductPage({ params }: PageProps) {
  const { id } = await params;
  const product = await getProductById(id);
  if (!product) notFound();

  const inquiryItemCount = await prisma.inquiryItem.count({
    where: { productId: product.id },
  });

  const initial: ProductFormInitial = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    categorySlug: product.categorySlug,
    brand: product.brand,
    shortDescription: product.shortDescription,
    description: product.description,
    specsText: specsToText(product.specs),
    tagsText: productTags(product).join(", "),
    imageUrl: product.imageUrl,
    moq: product.moq,
    unit: product.unit,
    leadTimeDays: product.leadTimeDays,
    featured: product.featured,
    status: product.status,
  };

  return (
    <div className="mx-auto max-w-4xl">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft" aria-label="Breadcrumb">
        <Link href="/admin/products" className="hover:text-ink">
          Products
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-semibold text-ink">{product.name}</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={product.status} />
            {product.featured && <span className="badge badge-ember">Featured</span>}
            <span className="text-xs text-ink-soft">
              Updated {formatDateTime(product.updatedAt)}
            </span>
          </div>
          <h1 className="display mt-3 text-[clamp(26px,3vw,36px)] leading-tight">{product.name}</h1>
          <p className="mt-2 text-sm text-ink-soft">
            <span className="font-mono">/{product.slug}</span> · {product.category} ·{" "}
            {inquiryItemCount} {inquiryItemCount === 1 ? "inquiry line" : "inquiry lines"} requested
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {product.status === "PUBLISHED" && (
            <Link href={`/products/${product.slug}`} className="btn btn-outline btn-sm">
              View public page →
            </Link>
          )}
          <Link href="/admin/products" className="btn btn-ghost btn-sm">
            ← All products
          </Link>
        </div>
      </div>

      <div className="mt-8">
        <ProductForm initial={initial} />
      </div>

      <section className="card mt-10 border-[#f2c4bf] p-5">
        <h2 className="text-sm font-semibold text-ink">Danger zone</h2>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-soft">
          Deleting a product removes it from the catalogue and search. Existing inquiries keep a
          snapshot of the product name and quantity, and quotes already submitted are unaffected.
        </p>
        <div className="mt-3">
          <DeleteProductButton productId={product.id} productName={product.name} />
        </div>
      </section>
    </div>
  );
}
