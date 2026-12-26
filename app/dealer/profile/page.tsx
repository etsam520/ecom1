import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import StatusPill from "@/components/StatusPill";
import DealerProfileForm, {
  type DealerProfileInitial,
} from "@/components/dealer/DealerProfileForm";
import { requireRole } from "@/lib/auth";
import {
  CATALOG_CATEGORIES,
  SUPPLY_REGION_LABELS,
  normalizeVisibility,
} from "@/lib/catalog";
import { formatDate, parseStringList } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Dealer profile & visibility",
  description: "Edit your dealership profile, product categories, brands and what buyers can see.",
};

function InfoBlock({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">{label}</p>
      <div className="mt-1 text-sm leading-relaxed text-ink">{children}</div>
    </div>
  );
}

export default async function DealerProfilePage() {
  const user = await requireRole("DEALER", "/dealer/profile");
  if (!user.dealerId) redirect("/login");

  const dealer = await prisma.dealer.findUnique({ where: { id: user.dealerId } });
  if (!dealer) redirect("/login");

  const categories = parseStringList(dealer.categories);
  const brands = parseStringList(dealer.brands);
  const highlights = parseStringList(dealer.highlights);
  const regions = parseStringList(dealer.supplyRegions);
  const visibility = normalizeVisibility(dealer.visibility);
  const isSynced = dealer.source === "FIRMEXPO";
  const hiddenFields = Object.entries(visibility)
    .filter(([, shown]) => !shown)
    .map(([field]) => field);

  const initial: DealerProfileInitial = {
    companyName: dealer.companyName || dealer.name,
    contactName: dealer.contactName,
    contactRole: dealer.contactRole,
    phone: dealer.phone,
    website: dealer.website,
    address: dealer.address,
    description: dealer.description,
    brands: brands.join("\n"),
    highlights: highlights.join("\n"),
    logoUrl: dealer.logoUrl,
    coverImageUrl: dealer.coverImageUrl,
    supplyRange: dealer.supplyRange === "SELECTED_REGION" ? "SELECTED_REGION" : "WORLDWIDE",
    categories,
    supplyRegions: regions,
    visibility,
  };

  const categoryOptions = CATALOG_CATEGORIES.map((category) => ({
    value: category.name,
    label: category.name,
  }));
  const regionOptions = Object.entries(SUPPLY_REGION_LABELS).map(([value, label]) => ({
    value,
    label,
  }));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="kicker">Dealer portal</span>
          <h1 className="display mt-3 text-[clamp(26px,3vw,36px)]">Profile &amp; visibility</h1>
          <p className="lead mt-2">
            Buyers choose dealers based on what they see here. Keep your categories, brands and
            description accurate so you are matched to the right inquiries.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/dealers/${dealer.id}`} className="btn btn-outline btn-sm">
            View public profile →
          </Link>
          <Link href="/dealer" className="btn btn-ghost btn-sm">
            ← Back to overview
          </Link>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-ink-soft">
        <StatusPill status={dealer.tier} />
        <StatusPill status={dealer.source} />
        {dealer.lastSyncedAt && <span>Last synced {formatDate(dealer.lastSyncedAt)}</span>}
        {dealer.sourceUpdatedAt && <span>· Source updated {formatDate(dealer.sourceUpdatedAt)}</span>}
      </div>

      {isSynced ? (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex flex-col gap-5">
            <div className="alert alert-info">
              <strong>Your listing is synchronised from FirmExpo.</strong> Company details,
              description, categories and brands are managed on your FirmExpo profile and refreshed
              automatically, so editing is disabled here. To change something, update your listing
              on firmexpo.com or email{" "}
              <a href="mailto:community@firmexpo.com" className="font-semibold underline">
                community@firmexpo.com
              </a>
              .
            </div>

            <section className="card card-pad">
              <h2 className="text-lg font-semibold text-ink">Listing summary</h2>
              <div className="mt-4 flex flex-col gap-4">
                <InfoBlock label="Description">
                  <p className="whitespace-pre-line">{dealer.description || "No description yet."}</p>
                </InfoBlock>
                <div className="grid gap-4 sm:grid-cols-2">
                  <InfoBlock label="Company name">{dealer.companyName || dealer.name}</InfoBlock>
                  <InfoBlock label="Contact">
                    {dealer.contactName || "—"}
                    {dealer.contactRole ? ` · ${dealer.contactRole}` : ""}
                  </InfoBlock>
                  <InfoBlock label="Business email">
                    <span className="break-all">{dealer.email || "—"}</span>
                  </InfoBlock>
                  <InfoBlock label="Phone">{dealer.phone || "—"}</InfoBlock>
                  <InfoBlock label="Website">
                    {dealer.website ? (
                      <a href={dealer.website} target="_blank" rel="noopener noreferrer" className="link-ember break-all">
                        {dealer.website}
                      </a>
                    ) : (
                      "—"
                    )}
                  </InfoBlock>
                  <InfoBlock label="Address">{dealer.address || "—"}</InfoBlock>
                </div>
                <InfoBlock label="Product categories">
                  {categories.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {categories.map((category) => (
                        <span key={category} className="badge badge-slate normal-case tracking-normal">
                          {category}
                        </span>
                      ))}
                    </div>
                  ) : (
                    "—"
                  )}
                </InfoBlock>
                <InfoBlock label="Brands">
                  {brands.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {brands.map((brand) => (
                        <span key={brand} className="badge badge-slate normal-case tracking-normal">
                          {brand}
                        </span>
                      ))}
                    </div>
                  ) : (
                    "—"
                  )}
                </InfoBlock>
                <InfoBlock label="Highlights">
                  {highlights.length > 0 ? (
                    <ul className="list-disc pl-5">
                      {highlights.map((highlight) => (
                        <li key={highlight}>{highlight}</li>
                      ))}
                    </ul>
                  ) : (
                    "—"
                  )}
                </InfoBlock>
                <InfoBlock label="Supply range">
                  {dealer.supplyRange === "SELECTED_REGION"
                    ? regions.map((region) => SUPPLY_REGION_LABELS[region] ?? region).join(", ") || "Selected regions"
                    : "Worldwide"}
                </InfoBlock>
              </div>
            </section>
          </div>

          <aside className="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start">
            <div className="card card-pad">
              <h3 className="text-sm font-semibold text-ink">Why can&apos;t I edit this?</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                FirmExpo Ecom keeps a single source of truth for synced dealers. The regular sync
                overwrites synced fields with the latest FirmExpo data, so changes here would be
                lost. Update your FirmExpo listing and it will appear here after the next sync
                (automatic every 15 minutes, or triggered by an administrator).
              </p>
            </div>
            <div className="card card-pad">
              <h3 className="text-sm font-semibold text-ink">Visibility</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                {hiddenFields.length === 0
                  ? "All of your listing fields are currently shown on your public profile."
                  : `${hiddenFields.length} field${hiddenFields.length === 1 ? " is" : "s are"} hidden from your public profile.`}
              </p>
            </div>
          </aside>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            <DealerProfileForm
              initial={initial}
              email={dealer.email || user.email}
              categoryOptions={categoryOptions}
              regionOptions={regionOptions}
            />
          </div>

          <aside className="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start">
            <div className="card card-pad">
              <h3 className="text-sm font-semibold text-ink">Your public listing</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                Buyers browse dealers by category, brand and supply region. A complete profile with a
                clear description and highlights wins more quote requests.
              </p>
              <Link href={`/dealers/${dealer.id}`} className="link-ember mt-2 inline-block text-sm">
                View public profile →
              </Link>
            </div>
            <div className="card card-pad bg-[#fff8f0]">
              <h3 className="text-sm font-semibold text-ink">How you get matched</h3>
              <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-4 text-[13px] leading-relaxed text-ink-soft">
                <li>Buyer inquiries are scored against your categories, brands and their product tags.</li>
                <li>Prime Dealers are notified first, then dealers by match score and rating.</li>
                <li>Each inquiry reaches at most 20 matching dealers.</li>
              </ul>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
