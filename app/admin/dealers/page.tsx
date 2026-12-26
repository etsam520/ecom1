import type { Metadata } from "next";
import Link from "next/link";
import DealerAvatar from "@/components/DealerAvatar";
import Pagination from "@/components/Pagination";
import StatusPill from "@/components/StatusPill";
import DealerAdminControls from "@/components/admin/DealerAdminControls";
import { formatRelative, parseStringList } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Manage dealers",
};

const PAGE_SIZE = 15;

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminDealersPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const tierFilter = sp.tier === "prime" || sp.tier === "standard" ? sp.tier : "all";
  const statusFilter =
    sp.status === "active" || sp.status === "inactive" ? sp.status : "all";
  const rawPage = typeof sp.page === "string" ? Number(sp.page) : 1;
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const dealers = await prisma.dealer.findMany({
    orderBy: [{ isActive: "desc" }, { tier: "desc" }, { name: "asc" }],
    include: {
      user: { select: { email: true, lastLoginAt: true } },
      _count: { select: { quotes: true, recipients: true } },
    },
  });

  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = dealers.filter((dealer) => {
    if (tierFilter === "prime" && dealer.tier !== "PRIME") return false;
    if (tierFilter === "standard" && dealer.tier !== "STANDARD") return false;
    if (statusFilter === "active" && !dealer.isActive) return false;
    if (statusFilter === "inactive" && dealer.isActive) return false;
    if (tokens.length === 0) return true;
    const haystack = [
      dealer.name,
      dealer.companyName,
      dealer.email,
      dealer.phone,
      dealer.address,
      dealer.sourceId ?? "",
      dealer.user?.email ?? "",
      ...parseStringList(dealer.brands),
      ...parseStringList(dealer.categories),
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasFilters = Boolean(q) || tierFilter !== "all" || statusFilter !== "all";

  const activeCount = dealers.filter((dealer) => dealer.isActive).length;
  const primeCount = dealers.filter((dealer) => dealer.isActive && dealer.tier === "PRIME").length;
  const inactiveCount = dealers.length - activeCount;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="kicker">Admin console</span>
          <h1 className="display mt-3 text-[clamp(26px,3vw,36px)]">Dealers</h1>
          <p className="lead mt-2">
            {dealers.length} dealers · {activeCount} active · {primeCount} Prime ·{" "}
            {inactiveCount} inactive. Synced firmexpo.com dealers are refreshed by the dealer sync.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/sync" className="btn btn-outline btn-sm">
            Sync console
          </Link>
        </div>
      </div>

      <form method="get" action="/admin/dealers" className="card mt-6 flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[220px] flex-1">
          <label className="label" htmlFor="dealer-search">
            Search
          </label>
          <input
            id="dealer-search"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Name, company, email, brand, category…"
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="dealer-tier-filter">
            Tier
          </label>
          <select id="dealer-tier-filter" name="tier" defaultValue={tierFilter} className="select">
            <option value="all">All tiers</option>
            <option value="prime">Prime Dealers</option>
            <option value="standard">Listed dealers</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="dealer-status-filter">
            Status
          </label>
          <select id="dealer-status-filter" name="status" defaultValue={statusFilter} className="select">
            <option value="all">Any status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <button type="submit" className="btn btn-dark btn-sm">
          Apply filters
        </button>
        {hasFilters && (
          <Link href="/admin/dealers" className="btn btn-ghost btn-sm">
            Reset
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <div className="card mt-6 px-6 py-14 text-center">
          <h2 className="text-lg font-semibold text-ink">
            {hasFilters ? "No dealers match those filters" : "No dealers yet"}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            {hasFilters
              ? "Try a different search or reset the filters."
              : "Run the dealer sync to import dealers from firmexpo.com."}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {hasFilters ? (
              <Link href="/admin/dealers" className="btn btn-outline btn-sm">
                Reset filters
              </Link>
            ) : (
              <Link href="/admin/sync" className="btn btn-primary btn-sm">
                Go to sync console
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
                  <th>Dealer</th>
                  <th>Contact</th>
                  <th>Categories</th>
                  <th>Tier &amp; status</th>
                  <th>Activity</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((dealer) => {
                  const categories = parseStringList(dealer.categories);
                  return (
                    <tr key={dealer.id} className={dealer.isActive ? "" : "bg-mist/40"}>
                      <td>
                        <div className="flex items-center gap-3">
                          <DealerAvatar
                            dealer={{ name: dealer.name, logoUrl: dealer.logoUrl }}
                            className="h-10 w-10"
                            textClassName="text-xs"
                          />
                          <div className="min-w-0">
                            <Link
                              href={`/dealers/${dealer.id}`}
                              className="font-semibold text-ink hover:text-brand-deep"
                            >
                              {dealer.name}
                            </Link>
                            <p className="mt-0.5 text-xs text-ink-soft">
                              {dealer.companyName || "—"}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <StatusPill status={dealer.source} />
                              {dealer.user && (
                                <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-soft">
                                  Portal claimed
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="text-xs">
                        <p className="break-all text-ink">{dealer.email || "—"}</p>
                        {dealer.phone && <p className="mt-0.5 text-ink-soft">{dealer.phone}</p>}
                        {dealer.user && dealer.user.email !== dealer.email && (
                          <p className="mt-0.5 break-all text-ink-soft">
                            Login: {dealer.user.email}
                          </p>
                        )}
                        {dealer.lastSyncedAt && (
                          <p className="mt-0.5 text-ink-soft">
                            Synced {formatRelative(dealer.lastSyncedAt)}
                          </p>
                        )}
                      </td>
                      <td className="text-xs">
                        {categories.length > 0 ? (
                          <div className="flex max-w-[230px] flex-wrap gap-1">
                            {categories.slice(0, 2).map((category) => (
                              <span
                                key={category}
                                className="badge badge-slate normal-case tracking-normal text-[10.5px]"
                              >
                                {category}
                              </span>
                            ))}
                            {categories.length > 2 && (
                              <span className="self-center text-[11px] text-ink-soft">
                                +{categories.length - 2}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-ink-soft">—</span>
                        )}
                      </td>
                      <td>
                        <div className="flex flex-col items-start gap-1.5">
                          <StatusPill status={dealer.tier} />
                          {dealer.isActive ? (
                            <span className="badge badge-green">Active</span>
                          ) : (
                            <span className="badge badge-red">Inactive</span>
                          )}
                        </div>
                      </td>
                      <td className="text-xs">
                        <p>
                          <strong className="text-ink">{dealer._count.quotes}</strong> quotes
                        </p>
                        <p className="text-ink-soft">{dealer._count.recipients} requests</p>
                        <p className="mt-0.5 text-ink-soft">
                          Rating {dealer.ratingAvg > 0 ? dealer.ratingAvg.toFixed(1) : "—"} (
                          {dealer.ratingCount})
                        </p>
                      </td>
                      <td>
                        <DealerAdminControls
                          dealerId={dealer.id}
                          dealerName={dealer.name}
                          tier={dealer.tier}
                          isActive={dealer.isActive}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule px-4 py-3 text-xs text-ink-soft">
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length} dealers
            </span>
            <span>Prime Dealers are notified first for matching inquiries.</span>
          </div>
        </div>
      )}

      <Pagination
        page={safePage}
        totalPages={totalPages}
        basePath="/admin/dealers"
        searchParams={{
          q: q || undefined,
          tier: tierFilter !== "all" ? tierFilter : undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
        }}
      />
    </div>
  );
}
