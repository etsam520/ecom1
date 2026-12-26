import type { Metadata } from "next";
import Link from "next/link";
import DealerCard from "@/components/DealerCard";
import JsonLd from "@/components/JsonLd";
import { listDirectoryDealers } from "@/lib/directory";
import { CATALOG_CATEGORIES, findCategory } from "@/lib/catalog";
import { truncate } from "@/lib/format";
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
import { ensureFreshDealerSync } from "@/lib/sync";

const DEFAULT_DESCRIPTION =
  "Browse Prime Dealers and listed industrial suppliers on FirmExpo Ecom. Send one inquiry and matching dealers quote you — no online checkout.";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function buildDealersPath(filters: { category?: string; tier?: "prime" | "all" }): string {
  const search = new URLSearchParams();
  if (filters.category) search.set("category", filters.category);
  if (filters.tier === "prime") search.set("tier", "prime");
  const query = search.toString();
  return query ? `/dealers?${query}` : "/dealers";
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const sp = await searchParams;
  const q = first(sp.q).trim();
  const category = findCategory(first(sp.category));
  const tier = first(sp.tier) === "prime" ? "prime" : "all";

  const title = q
    ? `Dealer search results for “${truncate(q, 48)}”`
    : category && tier === "prime"
      ? `Prime ${category.name} dealers`
      : category
        ? `${category.name} dealers & suppliers`
        : tier === "prime"
          ? "Prime Dealers"
          : "Dealer directory";
  const description = q
    ? `Suppliers matching “${truncate(q, 60)}” in the ${site.name} dealer directory. Send one inquiry and matching dealers quote you.`
    : category
      ? `Prime Dealers and industrial suppliers of ${category.name} on ${site.name}. Send one inquiry and up to ${MAX_INQUIRY_DEALERS} matching dealers can quote you.`
      : tier === "prime"
        ? `Prime Dealers on ${site.name} are established industrial suppliers with complete profiles, matched and notified before standard listings.`
        : DEFAULT_DESCRIPTION;

  const path = buildDealersPath({ category: category?.slug, tier });
  const image = {
    url: ogImageUrl({
      kind: "page",
      title: title.replace(/^Dealer search results for /, "Dealers: "),
      subtitle: category ? category.tagline : "Prime Dealers · Industrial suppliers",
    }),
    alt: `${title} — ${site.name}`,
  };
  const sharePath = q ? `/dealers?q=${encodeURIComponent(q)}` : path;

  return {
    title,
    description,
    ...(q ? { robots: NOINDEX_FOLLOW_ROBOTS } : { alternates: { canonical: path } }),
    openGraph: buildOpenGraph({ title, description, path: sharePath, image }),
    twitter: buildTwitter({ title, description, image }),
  };
}

export default async function DealersPage({ searchParams }: { searchParams: SearchParams }) {
  await ensureFreshDealerSync();
  const sp = await searchParams;
  const q = first(sp.q).trim();
  const category = first(sp.category);
  const tier = first(sp.tier) === "prime" ? "prime" : "all";

  const result = await listDirectoryDealers({ q, category, tier });
  const activeCategory = findCategory(category);
  const hasFilters = Boolean(q || category || tier === "prime");

  const listPath = buildDealersPath({ category: activeCategory?.slug, tier });
  const listName = activeCategory
    ? `${activeCategory.name} dealers`
    : tier === "prime"
      ? "Prime Dealers"
      : "Dealer directory";
  const crumbs: Crumb[] = [
    { name: "Home", path: "/" },
    { name: "Dealers", path: "/dealers" },
  ];
  if (activeCategory) {
    crumbs.push({
      name: activeCategory.name,
      path: buildDealersPath({ category: activeCategory.slug, tier }),
    });
  }
  if (tier === "prime") crumbs.push({ name: "Prime Dealers", path: buildDealersPath({ category: activeCategory?.slug, tier: "prime" }) });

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
          ...(result.dealers.length > 0
            ? [
                itemListLd({
                  idPath: listPath,
                  name: listName,
                  totalItems: result.total,
                  items: result.dealers.map((dealer) => ({
                    name: dealer.name,
                    path: `/dealers/${dealer.id}`,
                  })),
                }),
              ]
            : []),
        )}
      />
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-soft">
        <Link href="/" className="hover:text-ink">Home</Link>
        <span aria-hidden="true">/</span>
        {activeCategory || tier === "prime" ? (
          <Link href="/dealers" className="hover:text-ink">Dealers</Link>
        ) : (
          <span className="text-ink">Dealers</span>
        )}
        {activeCategory && (
          <>
            <span aria-hidden="true">/</span>
            <span className="text-ink">{activeCategory.name}</span>
          </>
        )}
        {tier === "prime" && (
          <>
            <span aria-hidden="true">/</span>
            <span className="text-ink">Prime Dealers</span>
          </>
        )}
      </nav>
      <div className="max-w-3xl">
        <span className="kicker">Dealer directory</span>
        <h1 className="display mt-3 text-[clamp(28px,3.4vw,42px)]">
          The dealers competing for your inquiry
        </h1>
        <p className="lead mt-3">
          Dealers are synchronised from the FirmExpo business directory. Prime Dealers are
          established suppliers with complete profiles and are notified before standard listings
          whenever a matching inquiry is sent.
        </p>
      </div>

      <form method="GET" action="/dealers" className="card mt-8 grid gap-4 p-5 md:grid-cols-[1.2fr_1fr_0.8fr_auto] md:items-end">
        <div>
          <label className="label" htmlFor="dealer-q">Search dealers</label>
          <input
            id="dealer-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Company, brand, country…"
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="dealer-category">Supplies category</label>
          <select id="dealer-category" name="category" defaultValue={activeCategory?.slug ?? ""} className="select">
            <option value="">Any category</option>
            {CATALOG_CATEGORIES.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="dealer-tier">Dealer tier</label>
          <select id="dealer-tier" name="tier" defaultValue={tier} className="select">
            <option value="all">All dealers</option>
            <option value="prime">Prime dealers only</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button type="submit" className="btn btn-primary">Apply</button>
          {hasFilters && (
            <Link href="/dealers" className="btn btn-ghost">Clear</Link>
          )}
        </div>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          <strong className="text-ink">{result.total}</strong>{" "}
          {result.total === 1 ? "dealer" : "dealers"} found ·{" "}
          <strong className="text-ink">{result.primeCount}</strong> Prime
          {activeCategory && (
            <>
              {" "}· supplying <strong className="text-ink">{activeCategory.name}</strong>
            </>
          )}
          {q && (
            <>
              {" "}· matching <strong className="text-ink">“{q}”</strong>
            </>
          )}
        </p>
        <Link href="/products" className="link-ember text-sm">
          Send an inquiry instead →
        </Link>
      </div>

      {result.dealers.length === 0 ? (
        <div className="card mt-6 flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="font-laila text-3xl font-bold text-brand/40">0</span>
          <h2 className="text-xl font-semibold text-ink">No dealers match those filters</h2>
          <p className="max-w-md text-sm text-ink-soft">
            Try a different category, search a brand name, or view all active dealers.
          </p>
          <Link href="/dealers" className="btn btn-primary mt-2">Show all dealers</Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {result.dealers.map((dealer) => (
            <DealerCard key={dealer.id} dealer={dealer} />
          ))}
        </div>
      )}

      <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-2xl bg-ink p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="text-xl font-semibold !text-white">Are you a dealer listed with FirmExpo?</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-white/70">
            Claim your dealership with the business email on your profile to receive matching quote
            requests, submit quotes and build your review score on FirmExpo Ecom.
          </p>
        </div>
        <Link href="/register?tab=dealer" className="btn btn-primary shrink-0">
          Claim your dealership
        </Link>
      </div>
    </div>
  );
}
