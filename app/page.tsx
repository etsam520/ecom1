import type { Metadata } from "next";
import Link from "next/link";
import CategoryArt from "@/components/CategoryArt";
import DealerCard from "@/components/DealerCard";
import JsonLd from "@/components/JsonLd";
import ProductCard from "@/components/ProductCard";
import { toPublicDealer } from "@/lib/dealers";
import { prisma } from "@/lib/prisma";
import { getCatalogFacets, getFeaturedProducts } from "@/lib/products";
import {
  buildOpenGraph,
  buildTwitter,
  itemListLd,
  jsonLdGraph,
  ogImageUrl,
  webPageLd,
} from "@/lib/seo";
import { MAX_INQUIRY_DEALERS, site } from "@/lib/site";
import { ensureFreshDealerSync } from "@/lib/sync";

const HOME_TITLE = `${site.name} — ${site.tagline}`;
const HOME_IMAGE = {
  url: ogImageUrl({ kind: "site" }),
  alt: `${site.name} — ${site.tagline}`,
};

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: site.description,
  alternates: { canonical: "/" },
  openGraph: buildOpenGraph({
    title: HOME_TITLE,
    description: site.description,
    path: "/",
    image: HOME_IMAGE,
  }),
  twitter: buildTwitter({
    title: HOME_TITLE,
    description: site.description,
    image: HOME_IMAGE,
  }),
};

const STEPS = [
  {
    title: "Select the products you need",
    body: "Browse heavy materials, machinery, automation parts and MRO lines. Add what you need to your inquiry list with the quantities you want.",
    tag: "01",
  },
  {
    title: "Send one inquiry",
    body: `Tell us where the order must be delivered. We match your list to up to ${MAX_INQUIRY_DEALERS} active dealers whose product lines match what you selected.`,
    tag: "02",
  },
  {
    title: "Dealers send quotes",
    body: "Prime dealers are contacted first. Each dealer reviews your requirement and submits pricing, lead time, availability and payment terms.",
    tag: "03",
  },
  {
    title: "Compare and make a deal",
    body: "Compare quotes side by side, message dealers with questions and accept the offer that suits you. There is no online checkout — you and the dealer finalise the order directly.",
    tag: "04",
  },
];

const TRUST_POINTS = [
  {
    title: "No direct buy button — by design",
    body: "Heavy materials and industrial equipment are quoted, not added to a cart. Every price you receive is a dealer's real offer for your quantity and destination.",
  },
  {
    title: "Prime dealers come first",
    body: "Prime Dealers are established suppliers with complete profiles. They are matched and notified before standard listings, and they carry a Prime badge across the marketplace.",
  },
  {
    title: "Dealers from the FirmExpo network",
    body: "Listings are synchronised from the FirmExpo business directory, so you are reaching real industrial suppliers who exhibit and operate in this market.",
  },
];

export default async function HomePage() {
  await ensureFreshDealerSync();

  const [facets, featured, activeDealers, primeCount, reviewCount, awardedCount, primeRows] =
    await Promise.all([
      getCatalogFacets(),
      getFeaturedProducts(6),
      prisma.dealer.count({ where: { isActive: true } }),
      prisma.dealer.count({ where: { isActive: true, tier: "PRIME" } }),
      prisma.dealerReview.count(),
      prisma.inquiry.count({ where: { status: "AWARDED" } }),
      prisma.dealer.findMany({
        where: { isActive: true, tier: "PRIME" },
        orderBy: [{ ratingAvg: "desc" }, { ratingCount: "desc" }, { name: "asc" }],
        take: 4,
      }),
    ]);

  const primeDealers = primeRows.map(toPublicDealer);

  return (
    <>
      <JsonLd
        data={jsonLdGraph(
          webPageLd({
            path: "/",
            name: HOME_TITLE,
            description: site.description,
          }),
          itemListLd({
            idPath: "/",
            name: "Industrial sourcing categories",
            items: facets.categories.map((category) => ({
              name: category.name,
              path: `/categories/${category.slug}`,
            })),
          }),
        )}
      />
      <section className="hero-glow relative overflow-hidden">
        <div className="pointer-events-none absolute right-0 top-0 h-full w-1/2 dot-grid opacity-40 [mask-image:linear-gradient(to_left,black,transparent)]" aria-hidden="true" />
        <div className="container-x relative grid items-center gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
          <div className="animate-fade-up">
            <span className="kicker">{site.tagline}</span>
            <h1 className="display mt-4 text-[clamp(34px,4.6vw,58px)]">
              Source heavy materials &amp; equipment.{" "}
              <span className="text-brand-deep">Get quotes from up to {MAX_INQUIRY_DEALERS} dealers.</span>
            </h1>
            <p className="lead mt-5 max-w-xl">
              FirmExpo Ecom is the B2B sourcing marketplace for industrial buyers. Select the
              products you need, send one inquiry, and matching Prime and listed dealers send you
              real quotes to compare — no online checkout, no guesswork.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/products" className="btn btn-primary btn-lg">
                Browse products
              </Link>
              <Link href="#how-it-works" className="btn btn-outline btn-lg">
                See how it works
              </Link>
            </div>
            <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-ink-soft">
              <li className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-brand" /> No online checkout
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-brand" /> One inquiry reaches many dealers
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-brand" /> Compare quotes &amp; message dealers
              </li>
            </ul>
          </div>

          <div className="relative animate-fade-up pb-6 pl-2 pr-2 sm:pb-10" style={{ animationDelay: "120ms" }}>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <CategoryArt art="cnc" className="h-40 rounded-2xl shadow-lg sm:h-52" />
              <CategoryArt art="steel" className="mt-7 h-40 rounded-2xl shadow-lg sm:mt-10 sm:h-52" />
              <CategoryArt art="handling" className="h-40 rounded-2xl shadow-lg sm:h-52" />
              <CategoryArt art="automation" className="mt-7 h-40 rounded-2xl shadow-lg sm:mt-10 sm:h-52" />
            </div>
            <div className="card absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-3 px-4 py-3 shadow-xl sm:px-5 sm:py-4">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff1e3] text-lg text-brand-deep">
                ⇄
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">One inquiry list</p>
                <p className="text-sm font-bold text-ink sm:text-base">Up to {MAX_INQUIRY_DEALERS} dealer quotes</p>
              </div>
            </div>
            <div className="card absolute -left-1 top-2 hidden items-center gap-2 px-3 py-2 shadow-lg sm:flex">
              <span className="badge badge-prime">Prime</span>
              <span className="text-xs font-semibold text-ink">Dealers notified first</span>
            </div>
            <div className="card absolute -right-1 bottom-0 hidden items-center gap-2 px-3 py-2 shadow-lg sm:flex">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#e8f7ee] text-[12px] font-bold text-[#157347]">✓</span>
              <span className="text-xs font-semibold text-ink">Compare offers side by side</span>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-rule bg-white/70">
        <div className="container-x grid grid-cols-2 gap-6 py-8 md:grid-cols-4">
          {[
            { value: facets.totalProducts, label: "Products listed for inquiry" },
            { value: activeDealers, label: "Active dealers" },
            { value: primeCount, label: "Prime dealers" },
            { value: facets.categories.length, label: "Industrial categories" },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col">
              <span className="font-laila text-3xl font-bold text-ink sm:text-4xl">{stat.value}</span>
              <span className="mt-1 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
                {stat.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="container-x scroll-mt-24 py-16 sm:py-20">
        <div className="max-w-2xl">
          <span className="kicker">How FirmExpo Ecom works</span>
          <h2 className="display mt-3 text-[clamp(26px,3vw,38px)]">
            From product list to dealer quotes in four steps
          </h2>
          <p className="lead mt-3">
            You never pay online here. You describe what you need, dealers who supply it compete
            with real quotes, and you decide who to make the deal with.
          </p>
        </div>
        <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => (
            <li key={step.tag} className="card relative flex flex-col gap-3 p-6">
              <span className="font-laila text-4xl font-bold text-brand/30">{step.tag}</span>
              <h3 className="text-lg font-semibold leading-snug text-ink">{step.title}</h3>
              <p className="text-sm leading-relaxed text-ink-soft">{step.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/basket" className="btn btn-dark">
            Start your inquiry list
          </Link>
          <Link href="/how-it-works" className="btn btn-ghost">
            Read the full buying guide →
          </Link>
        </div>
      </section>

      <section className="border-y border-rule bg-mist/70 py-16 sm:py-20">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <span className="kicker">Shop by category</span>
              <h2 className="display mt-3 text-[clamp(26px,3vw,38px)]">
                Twelve categories built for heavy industry
              </h2>
              <p className="lead mt-3">
                From CNC spares and servo drives to structural steel and material handling — pick a
                category to see products and the dealers who supply them.
              </p>
            </div>
            <Link href="/categories" className="btn btn-outline">
              All categories
            </Link>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {facets.categories.map((category) => (
              <Link
                key={category.slug}
                href={`/categories/${category.slug}`}
                className="card group flex flex-col overflow-hidden transition-shadow duration-200 hover:shadow-[0_18px_40px_-24px_rgba(23,34,46,0.35)]"
              >
                <CategoryArt
                  art={category.art}
                  className="h-28 w-full transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="flex flex-1 flex-col gap-1.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[15px] font-semibold leading-snug text-ink group-hover:text-brand-deep">
                      {category.name}
                    </h3>
                    <span className="badge badge-slate shrink-0">{category.count}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-soft">{category.tagline}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container-x py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <span className="kicker">Featured products</span>
            <h2 className="display mt-3 text-[clamp(26px,3vw,38px)]">
              Popular lines buyers are requesting quotes for
            </h2>
          </div>
          <Link href="/products" className="btn btn-outline">
            View all products
          </Link>
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <section className="border-y border-rule bg-white py-16 sm:py-20">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <span className="kicker">Prime dealers</span>
              <h2 className="display mt-3 text-[clamp(26px,3vw,38px)]">
                Established suppliers, matched first
              </h2>
              <p className="lead mt-3">
                Prime Dealers hold complete profiles and proven supply lines. When your inquiry is
                sent, they are the first dealers we notify.
              </p>
            </div>
            <Link href="/dealers" className="btn btn-outline">
              Dealer directory
            </Link>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {primeDealers.map((dealer) => (
              <DealerCard key={dealer.id} dealer={dealer} />
            ))}
          </div>
        </div>
      </section>

      <section className="container-x py-16 sm:py-20">
        <div className="grid gap-5 md:grid-cols-3">
          {TRUST_POINTS.map((point) => (
            <div key={point.title} className="rounded-2xl border border-rule bg-paper p-6">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-sm font-bold text-brand-soft">
                ✦
              </span>
              <h3 className="mt-4 text-lg font-semibold leading-snug text-ink">{point.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{point.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-center text-sm text-ink-soft">
          Since launch: <strong className="text-ink">{reviewCount}</strong> dealer reviews and{" "}
          <strong className="text-ink">{awardedCount}</strong> deals agreed through FirmExpo Ecom.
        </p>
      </section>

      <section className="container-x pb-4">
        <div className="relative overflow-hidden rounded-3xl bg-ink px-6 py-12 text-white sm:px-12 sm:py-14">
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-60 blur-3xl"
            style={{ background: "radial-gradient(circle, rgba(236,116,10,0.55), transparent 70%)" }}
            aria-hidden="true"
          />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.3fr_0.7fr]">
            <div>
              <span className="kicker !text-brand-soft">Ready when you are</span>
              <h2 className="display mt-3 text-[clamp(26px,3vw,40px)] !text-white">
                Tell us what your plant needs. Let the right dealers come to you.
              </h2>
              <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/75">
                Build your inquiry list from any category, send it once, and compare quotes from
                up to {MAX_INQUIRY_DEALERS} matching dealers. Free for buyers.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/products" className="btn btn-primary btn-lg">
                  Start an inquiry
                </Link>
                <Link href="/dealers" className="btn btn-lg border border-white/25 bg-white/5 text-white hover:bg-white/10">
                  Browse dealers
                </Link>
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/5 p-6 backdrop-blur-sm">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-soft">
                Are you a dealer?
              </p>
              <p className="mt-2 text-sm leading-relaxed text-white/80">
                If your dealership is listed in the FirmExpo directory, claim your profile to
                receive matching quote requests and respond with quotes.
              </p>
              <Link href="/register?tab=dealer" className="btn btn-outline btn-sm mt-4 w-full">
                Claim your dealership
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
