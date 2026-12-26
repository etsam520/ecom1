import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DealerAvatar from "@/components/DealerAvatar";
import JsonLd from "@/components/JsonLd";
import ProductCard from "@/components/ProductCard";
import Stars from "@/components/Stars";
import StatusPill from "@/components/StatusPill";
import { findCategory } from "@/lib/catalog";
import { dealerCountry, supplyRegionLabel } from "@/lib/dealers";
import { getPublicDealerById } from "@/lib/directory";
import { formatDate, truncate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  NOINDEX_ROBOTS,
  breadcrumbLd,
  buildOpenGraph,
  buildTwitter,
  dealerOrganizationLd,
  jsonLdGraph,
  ogImageUrl,
  webPageLd,
} from "@/lib/seo";
import { site } from "@/lib/site";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const found = await getPublicDealerById(id);
  if (!found) return { title: "Dealer not found", robots: NOINDEX_ROBOTS };
  const { dealer, raw } = found;
  const description = dealer.description?.trim()
    ? truncate(dealer.description, 155)
    : `${dealer.name} supplies industrial products on ${site.name}. Send one inquiry and request a dealer quote.`;
  const path = `/dealers/${dealer.id}`;
  const country = dealer.address ? dealerCountry(dealer.address) : "";
  const image = {
    url: ogImageUrl({
      kind: "dealer",
      title: dealer.name,
      subtitle:
        [...(dealer.categories ?? raw.categories).slice(0, 2), country].filter(Boolean).join(" · ") ||
        (dealer.isPrime ? "Prime Dealer · FirmExpo network" : "Industrial supplier · FirmExpo network"),
    }),
    alt: `${dealer.name} — ${dealer.isPrime ? "Prime Dealer" : "industrial supplier"} on ${site.name}`,
  };
  return {
    title: dealer.name,
    description,
    alternates: { canonical: path },
    openGraph: buildOpenGraph({ title: dealer.name, description, path, type: "profile", image }),
    twitter: buildTwitter({ title: dealer.name, description, image }),
  };
}

export default async function DealerDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const found = await getPublicDealerById(id);
  if (!found) notFound();
  const { dealer, raw } = found;

  const canonicalCategories = raw.categories
    .map((name) => findCategory(name))
    .filter((category): category is NonNullable<typeof category> => Boolean(category));
  const categorySlugs = [...new Set(canonicalCategories.map((category) => category.slug))];

  const [reviews, products] = await Promise.all([
    prisma.dealerReview.findMany({
      where: { dealerId: dealer.id },
      orderBy: { createdAt: "desc" },
      take: 12,
      include: { buyer: { select: { name: true, company: true } } },
    }),
    categorySlugs.length > 0
      ? prisma.product.findMany({
          where: { status: "PUBLISHED", categorySlug: { in: categorySlugs } },
          orderBy: [{ featured: "desc" }, { name: "asc" }],
          take: 4,
        })
      : Promise.resolve([]),
  ]);

  const country = dealer.address ? dealerCountry(dealer.address) : "";
  const contactEmail = dealer.email || raw.email;
  const website = dealer.website;
  const hasContact = Boolean(dealer.contactName || dealer.phone || contactEmail || website || dealer.address);
  const dealerPath = `/dealers/${dealer.id}`;
  const dealerDescription = dealer.description?.trim()
    ? dealer.description
    : `${dealer.name} supplies industrial products on ${site.name}. Send one inquiry and request a dealer quote.`;

  return (
    <div className="container-x py-8 sm:py-10">
      <JsonLd
        data={jsonLdGraph(
          webPageLd({
            path: dealerPath,
            name: dealer.name,
            description: truncate(dealerDescription, 300),
            type: "ProfilePage",
          }),
          dealerOrganizationLd({
            id: dealer.id,
            name: dealer.name,
            description: dealer.description || dealerDescription,
            address: dealer.address,
            country,
            phone: dealer.phone,
            email: contactEmail,
            website,
            logoUrl: dealer.logoUrl || raw.logoUrl,
            categories: dealer.categories ?? raw.categories,
            brands: dealer.brands ?? raw.brands,
            areaServed: country || undefined,
            isPrime: dealer.isPrime,
            ratingAvg: dealer.ratingAvg,
            ratingCount: dealer.ratingCount,
          }),
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Dealers", path: "/dealers" },
            { name: dealer.name, path: dealerPath },
          ]),
        )}
      />
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-soft">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span aria-hidden="true">/</span>
        <Link href="/dealers" className="hover:text-ink">Dealers</Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink">{dealer.name}</span>
      </nav>

      <div className="card mt-6 overflow-hidden">
        <div className="relative h-32 bg-ink sm:h-40">
          {dealer.coverImageUrl ? (
            <img src={dealer.coverImageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <>
              <div className="absolute inset-0 dot-grid opacity-20" aria-hidden="true" />
              <div
                className="absolute -right-16 -top-20 h-64 w-64 rounded-full opacity-60 blur-3xl"
                style={{ background: "radial-gradient(circle, rgba(236,116,10,0.65), transparent 70%)" }}
                aria-hidden="true"
              />
            </>
          )}
        </div>
        <div className="relative px-5 pb-6 sm:px-8">
          <div className="-mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <DealerAvatar
                dealer={{ name: dealer.name, logoUrl: dealer.logoUrl }}
                className="h-20 w-20 border-4 border-white shadow-lg sm:h-24 sm:w-24"
                textClassName="text-2xl"
              />
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill status={dealer.isPrime ? "PRIME" : "STANDARD"} />
                  <Stars rating={dealer.ratingAvg} count={dealer.ratingCount} showValue size={14} />
                </div>
                <h1 className="display mt-1.5 text-[clamp(24px,3vw,36px)]">{dealer.name}</h1>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 sm:pb-1">
              <Link href="/products" className="btn btn-primary btn-sm">
                Send an inquiry
              </Link>
              <Link href={`/dealers?category=${categorySlugs[0] ?? ""}`} className="btn btn-outline btn-sm">
            {dealer.isPrime ? "More Prime dealers" : "Similar dealers"}
              </Link>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-soft">
            {country && (
              <span>
                <span className="font-semibold text-ink">Location:</span> {country}
              </span>
            )}
            {dealer.supplyRange && (
              <span>
                <span className="font-semibold text-ink">Supply range:</span>{" "}
                {dealer.supplyRange === "WORLDWIDE"
                  ? "Worldwide"
                  : dealer.supplyRegions && dealer.supplyRegions.length > 0
                    ? dealer.supplyRegions.map(supplyRegionLabel).join(", ")
                    : "Selected region"}
              </span>
            )}
            <span>
              <span className="font-semibold text-ink">Listed since:</span>{" "}
              {formatDate(dealer.createdAt)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-8">
          {dealer.description && (
            <section className="card card-pad">
              <h2 className="text-xl font-semibold text-ink">About {dealer.name}</h2>
              <div className="prose-copy mt-3">
                {dealer.description.split(/\n{2,}/).map((paragraph, index) => (
                  <p key={index} className="whitespace-pre-line">{paragraph}</p>
                ))}
              </div>
            </section>
          )}

          {dealer.highlights && dealer.highlights.length > 0 && (
            <section className="card card-pad">
              <h2 className="text-xl font-semibold text-ink">Why buyers work with them</h2>
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {dealer.highlights.map((highlight) => (
                  <li key={highlight} className="flex items-start gap-2.5 text-sm text-ink">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e8f7ee] text-[11px] font-bold text-[#157347]">
                      ✓
                    </span>
                    <span>{highlight}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {dealer.categories && dealer.categories.length > 0 && (
            <section className="card card-pad">
              <h2 className="text-xl font-semibold text-ink">Product lines &amp; brands</h2>
              <div className="mt-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-soft">Categories supplied</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {dealer.categories.map((categoryName) => {
                    const canonical = findCategory(categoryName);
                    return canonical ? (
                      <Link
                        key={categoryName}
                        href={`/categories/${canonical.slug}`}
                        className="badge badge-ember normal-case tracking-normal hover:border-brand-deep"
                      >
                        {categoryName}
                      </Link>
                    ) : (
                      <span key={categoryName} className="badge badge-slate normal-case tracking-normal">
                        {categoryName}
                      </span>
                    );
                  })}
                </div>
              </div>
              {dealer.brands && dealer.brands.length > 0 && (
                <div className="mt-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-soft">Brands handled</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {dealer.brands.map((brand) => (
                      <span
                        key={brand}
                        className="rounded-lg border border-rule bg-mist px-2.5 py-1 text-[13px] font-medium text-ink"
                      >
                        {brand}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          <section className="card card-pad">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold text-ink">Buyer reviews</h2>
              <Stars rating={dealer.ratingAvg} count={dealer.ratingCount} showValue size={15} />
            </div>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-ink-soft">
                No reviews yet. Reviews can only be left by buyers after a deal is agreed with this
                dealer on FirmExpo Ecom.
              </p>
            ) : (
              <ul className="mt-5 flex flex-col gap-4">
                {reviews.map((review) => (
                  <li key={review.id} className="rounded-xl border border-rule bg-paper p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Stars rating={review.rating} size={14} />
                      <span className="text-xs text-ink-soft">{formatDate(review.createdAt)}</span>
                    </div>
                    {review.title && (
                      <h3 className="mt-2 text-[15px] font-semibold text-ink">{review.title}</h3>
                    )}
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                      {review.comment}
                    </p>
                    <p className="mt-2.5 text-xs font-semibold text-ink-soft">
                      {review.buyer.name}
                      {review.buyer.company ? ` · ${review.buyer.company}` : ""}
                      <span className="ml-2 badge badge-green">Verified deal</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start">
          <div className="card card-pad">
            <h2 className="text-lg font-semibold text-ink">Contact {dealer.name}</h2>
            {hasContact ? (
              <dl className="mt-3 flex flex-col gap-3 text-sm">
                {dealer.contactName && (
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Contact</dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {dealer.contactName}
                      {dealer.contactRole ? ` · ${dealer.contactRole}` : ""}
                    </dd>
                  </div>
                )}
                {contactEmail && (
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Email</dt>
                    <dd className="mt-0.5">
                      <a href={`mailto:${contactEmail}`} className="link-ember break-all">{contactEmail}</a>
                    </dd>
                  </div>
                )}
                {dealer.phone && (
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Phone</dt>
                    <dd className="mt-0.5">
                      <a href={`tel:${dealer.phone.replace(/\s+/g, "")}`} className="link-ember">{dealer.phone}</a>
                    </dd>
                  </div>
                )}
                {website && (
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Website</dt>
                    <dd className="mt-0.5">
                      <a href={website} target="_blank" rel="noopener noreferrer" className="link-ember break-all">
                        {website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                      </a>
                    </dd>
                  </div>
                )}
                {dealer.address && (
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Address</dt>
                    <dd className="mt-0.5 whitespace-pre-line text-ink">{dealer.address}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="mt-2 text-sm text-ink-soft">
                Contact details are shared privately when you send an inquiry through FirmExpo Ecom.
              </p>
            )}
            <div className="mt-5 rounded-xl bg-[#fff7ec] p-3.5 text-[13px] leading-relaxed text-[#7a430b]">
              <strong>Get a quote:</strong> add products to your inquiry list and send one request.
              If this dealer supplies those categories, they will be notified to quote you.
            </div>
            <Link href="/products" className="btn btn-primary mt-4 w-full">
              Start an inquiry
            </Link>
          </div>

          <div className="card card-pad">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">Dealer snapshot</p>
            <ul className="mt-3 flex flex-col gap-2 text-sm text-ink">
              <li className="flex items-center justify-between gap-2">
                <span className="text-ink-soft">Tier</span>
                <StatusPill status={dealer.isPrime ? "PRIME" : "STANDARD"} />
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-ink-soft">Rating</span>
                <span className="font-semibold">
                  {dealer.ratingCount > 0 ? `${dealer.ratingAvg.toFixed(1)} / 5 (${dealer.ratingCount})` : "No reviews yet"}
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-ink-soft">Source</span>
                <StatusPill status={dealer.source} />
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-ink-soft">Brands</span>
                <span className="font-semibold">{dealer.brands?.length ?? 0}</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-ink-soft">Categories</span>
                <span className="font-semibold">{dealer.categories?.length ?? 0}</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {products.length > 0 && (
        <section className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="kicker">Products they can quote</span>
              <h2 className="display mt-2 text-[clamp(24px,2.6vw,34px)]">
                Popular lines in {dealer.name}&apos;s categories
              </h2>
            </div>
            <Link href={`/dealers?category=${categorySlugs[0] ?? ""}`} className="btn btn-outline btn-sm">
              Back to directory
            </Link>
          </div>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
