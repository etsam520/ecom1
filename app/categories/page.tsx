import type { Metadata } from "next";
import Link from "next/link";
import CategoryArt from "@/components/CategoryArt";
import JsonLd from "@/components/JsonLd";
import { getCatalogFacets } from "@/lib/products";
import {
  breadcrumbLd,
  buildOpenGraph,
  buildTwitter,
  itemListLd,
  jsonLdGraph,
  ogImageUrl,
  webPageLd,
} from "@/lib/seo";
import { MAX_INQUIRY_DEALERS, site } from "@/lib/site";

const DESCRIPTION =
  "Explore industrial sourcing categories on FirmExpo Ecom: CNC spares, automation, servo drives, PLCs, obsolete components, hydraulics, machinery, steel, handling, electrical, bearings and safety supplies.";
const IMAGE = {
  url: ogImageUrl({
    kind: "page",
    title: "Industrial sourcing categories",
    subtitle: "12 categories · Products quoted by matching dealers",
  }),
  alt: `Industrial sourcing categories — ${site.name}`,
};

export const metadata: Metadata = {
  title: "Categories",
  description: DESCRIPTION,
  alternates: { canonical: "/categories" },
  openGraph: buildOpenGraph({
    title: "Industrial sourcing categories",
    description: DESCRIPTION,
    path: "/categories",
    image: IMAGE,
  }),
  twitter: buildTwitter({
    title: "Industrial sourcing categories",
    description: DESCRIPTION,
    image: IMAGE,
  }),
};

export default async function CategoriesPage() {
  const facets = await getCatalogFacets();

  return (
    <div className="container-x py-10 sm:py-12">
      <JsonLd
        data={jsonLdGraph(
          webPageLd({
            path: "/categories",
            name: "Industrial sourcing categories",
            description: DESCRIPTION,
            type: "CollectionPage",
          }),
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Categories", path: "/categories" },
          ]),
          itemListLd({
            idPath: "/categories",
            name: "Industrial sourcing categories",
            items: facets.categories.map((category) => ({
              name: category.name,
              path: `/categories/${category.slug}`,
            })),
          }),
        )}
      />
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-soft">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink">Categories</span>
      </nav>
      <div className="max-w-3xl">
        <span className="kicker">Browse by category</span>
        <h1 className="display mt-3 text-[clamp(28px,3.4vw,42px)]">
          Every category is a direct line to matching dealers
        </h1>
        <p className="lead mt-3">
          Pick the category that fits your requirement. Inside you will find products ready for
          inquiry and the dealers who supply them. One inquiry goes out to up to{" "}
          {MAX_INQUIRY_DEALERS} matching dealers.
        </p>
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {facets.categories.map((category) => (
          <Link
            key={category.slug}
            href={`/categories/${category.slug}`}
            className="card group flex flex-col overflow-hidden transition-shadow duration-200 hover:shadow-[0_18px_40px_-24px_rgba(23,34,46,0.35)]"
          >
            <CategoryArt
              art={category.art}
              className="h-36 w-full transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <div className="flex flex-1 flex-col gap-2 p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold leading-snug text-ink group-hover:text-brand-deep">
                  {category.name}
                </h2>
                <span className="badge badge-slate shrink-0">
                  {category.count} {category.count === 1 ? "product" : "products"}
                </span>
              </div>
              <p className="text-[13px] font-semibold text-brand-deep">{category.tagline}</p>
              <p className="text-sm leading-relaxed text-ink-soft">{category.description}</p>
              <span className="mt-auto pt-3 text-sm font-semibold text-ink">
                Browse category <span className="text-brand">→</span>
              </span>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-rule bg-mist/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-ink">Can&apos;t find the exact product?</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Add the closest product to your inquiry list and describe what you need in the notes —
            dealers will quote to your requirement.
          </p>
        </div>
        <Link href="/products" className="btn btn-primary shrink-0">
          Search all products
        </Link>
      </div>
    </div>
  );
}
