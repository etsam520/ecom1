import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Pagination from "@/components/Pagination";
import StatusPill from "@/components/StatusPill";
import { requireRole } from "@/lib/auth";
import { formatCurrency, formatNumber, formatRelative } from "@/lib/format";
import { getDealerRfqList } from "@/lib/inquiries";

export const metadata: Metadata = {
  title: "Quote requests",
  description: "Every quote request matched to your dealership, with your response status.",
};

const PAGE_SIZE = 12;

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function DealerRfqsPage({ searchParams }: PageProps) {
  const user = await requireRole("DEALER", "/dealer/rfqs");
  if (!user.dealerId) redirect("/login");
  const sp = await searchParams;

  const statusParam = typeof sp.status === "string" ? sp.status : "all";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const rawPage = typeof sp.page === "string" ? Number(sp.page) : 1;
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const rfqs = await getDealerRfqList(user.dealerId);

  const needsResponse = (rfq: (typeof rfqs)[number]) =>
    rfq.inquiry.status === "OPEN" && (rfq.status === "NOTIFIED" || rfq.status === "VIEWED");
  const isInPlay = (rfq: (typeof rfqs)[number]) =>
    rfq.inquiry.status === "OPEN" && rfq.quote?.status === "SUBMITTED";
  const isWon = (rfq: (typeof rfqs)[number]) => rfq.quote?.status === "ACCEPTED";

  const tabs = [
    { key: "all", label: "All requests", count: rfqs.length },
    { key: "action", label: "Needs response", count: rfqs.filter(needsResponse).length },
    { key: "quoted", label: "Quoted", count: rfqs.filter(isInPlay).length },
    { key: "won", label: "Won", count: rfqs.filter(isWon).length },
    {
      key: "closed",
      label: "Closed",
      count: rfqs.filter((rfq) => !needsResponse(rfq) && !isInPlay(rfq) && !isWon(rfq)).length,
    },
  ];
  const activeTab = tabs.some((tab) => tab.key === statusParam) ? statusParam : "all";

  const needle = q.toLowerCase();
  const filtered = rfqs.filter((rfq) => {
    if (activeTab === "action" && !needsResponse(rfq)) return false;
    if (activeTab === "quoted" && !isInPlay(rfq)) return false;
    if (activeTab === "won" && !isWon(rfq)) return false;
    if (
      activeTab === "closed" &&
      (needsResponse(rfq) || isInPlay(rfq) || isWon(rfq))
    ) {
      return false;
    }
    if (!needle) return true;
    const haystack = [
      rfq.inquiry.reference,
      rfq.inquiry.title,
      rfq.inquiry.buyer.name,
      rfq.inquiry.buyer.company,
      ...rfq.inquiry.items.map((item) => item.productName),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const tabHref = (key: string) => {
    const params = new URLSearchParams();
    if (key !== "all") params.set("status", key);
    if (q) params.set("q", q);
    const query = params.toString();
    return query ? `/dealer/rfqs?${query}` : "/dealer/rfqs";
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="kicker">Dealer portal</span>
          <h1 className="display mt-3 text-[clamp(26px,3vw,36px)]">Quote requests</h1>
          <p className="lead mt-2">
            Buyers in your categories asked for quotes. Respond quickly — buyers usually compare
            several offers before choosing.
          </p>
        </div>
        <Link href="/dealer" className="btn btn-outline btn-sm">
          ← Back to overview
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const active = tab.key === activeTab;
          return (
            <Link
              key={tab.key}
              href={tabHref(tab.key)}
              aria-current={active ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "border-ink bg-ink text-white"
                  : "border-rule bg-white text-ink hover:border-ink/40"
              }`}
            >
              {tab.label}
              <span className={active ? "text-white/70" : "text-ink-soft"}>{tab.count}</span>
            </Link>
          );
        })}
      </div>

      <form method="get" action="/dealer/rfqs" className="mt-4 flex flex-wrap items-center gap-2">
        {activeTab !== "all" && <input type="hidden" name="status" value={activeTab} />}
        <label htmlFor="rfq-search" className="sr-only">
          Search quote requests
        </label>
        <input
          id="rfq-search"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Search by reference, product or buyer…"
          className="input max-w-md flex-1"
        />
        <button type="submit" className="btn btn-outline btn-sm">
          Search
        </button>
        {q && (
          <Link href={tabHref(activeTab)} className="btn btn-ghost btn-sm">
            Clear search
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <div className="card mt-6 flex flex-col items-center gap-3 px-6 py-14 text-center">
          <h2 className="text-lg font-semibold text-ink">
            {q
              ? `No quote requests match “${q}”`
              : activeTab === "all"
                ? "No quote requests yet"
                : "Nothing in this view"}
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-ink-soft">
            {q || activeTab !== "all"
              ? "Try a different search or switch tabs to see all of your requests."
              : "When a buyer requests products matching your categories and brands, the request appears here and you are notified in-app and by email."}
          </p>
          {(q || activeTab !== "all") && (
            <Link href="/dealer/rfqs" className="btn btn-outline btn-sm mt-1">
              View all requests
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {rows.map((rfq) => {
            const summary = rfq.inquiry.items
              .slice(0, 2)
              .map(
                (item) =>
                  `${item.productName} × ${formatNumber(item.quantity)} ${item.unit}`,
              )
              .join(" · ");
            const extra =
              rfq.inquiry.items.length > 2 ? ` +${rfq.inquiry.items.length - 2} more` : "";
            return (
              <article key={rfq.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold tracking-wide text-ink-soft">
                        {rfq.inquiry.reference}
                      </span>
                      <StatusPill status={rfq.status} />
                      {rfq.quote?.status === "ACCEPTED" && <StatusPill status="ACCEPTED" />}
                      <span className="text-xs text-ink-soft">
                        Received {formatRelative(rfq.notifiedAt)}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-[17px] font-semibold leading-snug text-ink">
                      <Link
                        href={`/dealer/rfqs/${rfq.inquiryId}`}
                        className="hover:text-brand-deep"
                      >
                        {rfq.inquiry.title}
                      </Link>
                    </h2>
                    <p className="mt-1 text-sm text-ink-soft">
                      {summary}
                      {extra}
                    </p>
                    <p className="mt-1.5 text-xs text-ink-soft">
                      Buyer: {rfq.inquiry.buyer.name}
                      {rfq.inquiry.buyer.company ? ` (${rfq.inquiry.buyer.company})` : ""}
                      {rfq.inquiry.buyer.country ? ` · ${rfq.inquiry.buyer.country}` : ""} ·{" "}
                      {rfq.inquiry.items.length}{" "}
                      {rfq.inquiry.items.length === 1 ? "item" : "items"}
                    </p>
                    {rfq.quote && (
                      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-mist px-3.5 py-2.5 text-xs">
                        <span className="font-semibold text-ink">
                          Your quote {rfq.quote.reference}
                        </span>
                        <span className="text-ink-soft">·</span>
                        <span className="font-semibold text-ink">
                          {formatCurrency(rfq.quote.totalAmount, rfq.quote.currency)}
                        </span>
                        <span className="text-ink-soft">
                          · {rfq.quote.leadTimeDays}-day lead time ·
                        </span>
                        <span className="text-ink-soft">
                          {rfq.quote.status === "ACCEPTED"
                            ? "Deal agreed — buyer accepted"
                            : rfq.quote.status === "SUBMITTED"
                              ? "Awaiting buyer decision"
                              : rfq.quote.status === "REJECTED"
                                ? "Not selected"
                                : "Withdrawn"}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-stretch gap-2">
                    {needsResponse(rfq) ? (
                      <Link
                        href={`/dealer/rfqs/${rfq.inquiryId}`}
                        className="btn btn-primary btn-sm"
                      >
                        Send a quote
                      </Link>
                    ) : isInPlay(rfq) ? (
                      <Link
                        href={`/dealer/rfqs/${rfq.inquiryId}`}
                        className="btn btn-outline btn-sm"
                      >
                        View / revise quote
                      </Link>
                    ) : isWon(rfq) ? (
                      <Link
                        href={`/dealer/rfqs/${rfq.inquiryId}`}
                        className="btn btn-green btn-sm"
                      >
                        View deal & buyer
                      </Link>
                    ) : (
                      <Link
                        href={`/dealer/rfqs/${rfq.inquiryId}`}
                        className="btn btn-outline btn-sm"
                      >
                        View request
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Pagination
        page={safePage}
        totalPages={totalPages}
        basePath="/dealer/rfqs"
        searchParams={{
          q: q || undefined,
          status: activeTab !== "all" ? activeTab : undefined,
        }}
      />
    </div>
  );
}
