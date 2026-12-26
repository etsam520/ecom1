import type { Metadata } from "next";
import Link from "next/link";
import Pagination from "@/components/Pagination";
import StatusPill from "@/components/StatusPill";
import { formatDate, formatRelative, truncate } from "@/lib/format";
import { getAllInquiries } from "@/lib/inquiries";

export const metadata: Metadata = {
  title: "All inquiries",
};

const PAGE_SIZE = 15;

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
  { key: "awarded", label: "Awarded" },
  { key: "cancelled", label: "Cancelled" },
  { key: "closed", label: "Closed" },
] as const;

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminInquiriesPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const statusFilter = STATUS_TABS.some((tab) => tab.key === sp.status)
    ? (sp.status as (typeof STATUS_TABS)[number]["key"])
    : "all";
  const rawPage = typeof sp.page === "string" ? Number(sp.page) : 1;
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const inquiries = await getAllInquiries();

  const counts = {
    all: inquiries.length,
    open: inquiries.filter((inquiry) => inquiry.status === "OPEN").length,
    awarded: inquiries.filter((inquiry) => inquiry.status === "AWARDED").length,
    cancelled: inquiries.filter((inquiry) => inquiry.status === "CANCELLED").length,
    closed: inquiries.filter((inquiry) => inquiry.status === "CLOSED").length,
  };

  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = inquiries.filter((inquiry) => {
    if (statusFilter !== "all" && inquiry.status !== statusFilter.toUpperCase()) return false;
    if (tokens.length === 0) return true;
    const haystack = [
      inquiry.reference,
      inquiry.title,
      inquiry.buyer.name,
      inquiry.buyer.email,
      inquiry.buyer.company ?? "",
      inquiry.awardedQuote?.dealer.name ?? "",
      ...inquiry.items.map((item) => item.productName),
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasFilters = Boolean(q) || statusFilter !== "all";

  const tabHref = (key: string) => {
    const params = new URLSearchParams();
    if (key !== "all") params.set("status", key);
    if (q) params.set("q", q);
    const queryString = params.toString();
    return queryString ? `/admin/inquiries?${queryString}` : "/admin/inquiries";
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="kicker">Admin console</span>
          <h1 className="display mt-3 text-[clamp(26px,3vw,36px)]">Inquiries</h1>
          <p className="lead mt-2">
            Every request for quotation sent through the marketplace, with the dealers notified and the
            quotes received.
          </p>
        </div>
        <Link href="/admin" className="btn btn-ghost btn-sm">
          ← Overview
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <Link
              key={tab.key}
              href={tabHref(tab.key)}
              className={`badge normal-case tracking-normal ${
                active ? "badge-dark" : "badge-slate"
              }`}
              aria-current={active ? "page" : undefined}
            >
              {tab.label} ({counts[tab.key]})
            </Link>
          );
        })}
      </div>

      <form method="get" action="/admin/inquiries" className="card mt-4 flex flex-wrap items-end gap-3 p-4">
        {statusFilter !== "all" && <input type="hidden" name="status" value={statusFilter} />}
        <div className="min-w-[220px] flex-1">
          <label className="label" htmlFor="inquiry-search">
            Search inquiries
          </label>
          <input
            id="inquiry-search"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Reference, title, buyer, company, product…"
            className="input"
          />
        </div>
        <button type="submit" className="btn btn-dark btn-sm">
          Search
        </button>
        {hasFilters && (
          <Link href="/admin/inquiries" className="btn btn-ghost btn-sm">
            Reset
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <div className="card mt-6 px-6 py-14 text-center">
          <h2 className="text-lg font-semibold text-ink">
            {hasFilters ? "No inquiries match those filters" : "No inquiries yet"}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            {hasFilters
              ? "Try a different search, status tab or reset the filters."
              : "When a buyer sends an inquiry from their basket it will appear here."}
          </p>
          {hasFilters && (
            <div className="mt-4 flex justify-center">
              <Link href="/admin/inquiries" className="btn btn-outline btn-sm">
                Reset filters
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="card mt-6 overflow-hidden">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Inquiry</th>
                  <th>Buyer</th>
                  <th className="text-right">Dealers</th>
                  <th className="text-right">Quotes</th>
                  <th>Status</th>
                  <th>Sent</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((inquiry) => (
                  <tr key={inquiry.id}>
                    <td>
                      <p className="font-mono text-[11px] font-bold text-ink-soft">
                        {inquiry.reference}
                      </p>
                      <Link
                        href={`/inquiries/${inquiry.id}`}
                        className="mt-0.5 block font-semibold text-ink hover:text-brand-deep"
                      >
                        {inquiry.title}
                      </Link>
                      <p className="mt-0.5 max-w-[340px] text-xs text-ink-soft">
                        {truncate(
                          inquiry.items
                            .map((item) => `${item.productName} × ${item.quantity} ${item.unit}`)
                            .join(", "),
                          140,
                        )}
                      </p>
                      {inquiry.awardedQuote && (
                        <p className="mt-0.5 text-xs font-medium text-ink">
                          Awarded to {inquiry.awardedQuote.dealer.name}
                        </p>
                      )}
                    </td>
                    <td className="text-xs">
                      <p className="font-medium text-ink">{inquiry.buyer.name}</p>
                      {inquiry.buyer.company && (
                        <p className="mt-0.5 text-ink-soft">{inquiry.buyer.company}</p>
                      )}
                      <p className="mt-0.5 break-all text-ink-soft">{inquiry.buyer.email}</p>
                    </td>
                    <td className="text-right text-xs">{inquiry._count.recipients}</td>
                    <td className="text-right text-xs font-semibold text-ink">
                      {inquiry._count.quotes}
                    </td>
                    <td>
                      <StatusPill status={inquiry.status} />
                    </td>
                    <td className="whitespace-nowrap text-xs">
                      {formatDate(inquiry.createdAt)}
                      <span className="block text-ink-soft">
                        {formatRelative(inquiry.createdAt)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap text-right">
                      <Link href={`/inquiries/${inquiry.id}`} className="link-ember text-xs">
                        Open →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-rule px-4 py-3 text-xs text-ink-soft">
            Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
            {filtered.length} inquiries · {counts.open} open · {counts.awarded} awarded
          </div>
        </div>
      )}

      <Pagination
        page={safePage}
        totalPages={totalPages}
        basePath="/admin/inquiries"
        searchParams={{
          q: q || undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
        }}
      />
    </div>
  );
}
