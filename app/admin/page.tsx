import type { Metadata } from "next";
import Link from "next/link";
import StatusPill from "@/components/StatusPill";
import { formatDate, formatDateTime, formatRelative } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Admin overview",
};

export default async function AdminOverviewPage() {
  const [
    activeDealers,
    inactiveDealers,
    primeDealers,
    publishedProducts,
    draftProducts,
    openInquiries,
    awardedInquiries,
    cancelledInquiries,
    totalInquiries,
    submittedQuotes,
    acceptedQuotes,
    buyerCount,
    reviewCount,
    dealersBySource,
    recentInquiries,
    latestSync,
    latestSyncCount,
  ] = await Promise.all([
    prisma.dealer.count({ where: { isActive: true } }),
    prisma.dealer.count({ where: { isActive: false } }),
    prisma.dealer.count({ where: { isActive: true, tier: "PRIME" } }),
    prisma.product.count({ where: { status: "PUBLISHED" } }),
    prisma.product.count({ where: { status: "DRAFT" } }),
    prisma.inquiry.count({ where: { status: "OPEN" } }),
    prisma.inquiry.count({ where: { status: "AWARDED" } }),
    prisma.inquiry.count({ where: { status: "CANCELLED" } }),
    prisma.inquiry.count(),
    prisma.quote.count({ where: { status: "SUBMITTED" } }),
    prisma.quote.count({ where: { status: "ACCEPTED" } }),
    prisma.user.count({ where: { role: "BUYER" } }),
    prisma.dealerReview.count(),
    prisma.dealer.groupBy({ by: ["source"], _count: { _all: true } }),
    prisma.inquiry.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        buyer: { select: { name: true, company: true } },
        _count: { select: { quotes: true, recipients: true, items: true } },
        awardedQuote: {
          select: { totalAmount: true, currency: true, dealer: { select: { name: true } } },
        },
      },
    }),
    prisma.syncLog.findFirst({ orderBy: { startedAt: "desc" } }),
    prisma.syncLog.count(),
  ]);

  const sourceCounts = new Map(dealersBySource.map((row) => [row.source, row._count._all]));

  const stats = [
    {
      label: "Active dealers",
      value: activeDealers,
      detail: `${primeDealers} Prime · ${inactiveDealers} inactive`,
      href: "/admin/dealers",
    },
    {
      label: "Products",
      value: publishedProducts,
      detail: `${draftProducts} draft${draftProducts === 1 ? "" : "s"}`,
      href: "/admin/products",
    },
    {
      label: "Inquiries",
      value: totalInquiries,
      detail: `${openInquiries} open · ${awardedInquiries} awarded · ${cancelledInquiries} cancelled`,
      href: "/admin/inquiries",
    },
    {
      label: "Quotes submitted",
      value: submittedQuotes,
      detail: `${acceptedQuotes} accepted deal${acceptedQuotes === 1 ? "" : "s"}`,
      href: "/admin/inquiries",
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[clamp(26px,3vw,36px)]">Overview</h1>
          <p className="lead mt-2">
            Dealers, catalogue, inquiries and the FirmExpo sync at a glance.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/sync" className="btn btn-outline btn-sm">
            Dealer sync
          </Link>
          <Link href="/admin/products/new" className="btn btn-primary btn-sm">
            + New product
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="card p-4 transition-shadow hover:shadow-[0_18px_40px_-28px_rgba(23,34,46,0.35)] sm:p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
              {stat.label}
            </p>
            <p className="mt-1.5 font-laila text-3xl font-bold text-ink">{stat.value}</p>
            <p className="mt-1 text-xs text-ink-soft">{stat.detail}</p>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-ink">Recent inquiries</h2>
            <Link href="/admin/inquiries" className="link-ember text-sm">
              View all inquiries →
            </Link>
          </div>
          {recentInquiries.length === 0 ? (
            <div className="card mt-4 px-6 py-10 text-center text-sm text-ink-soft">
              No inquiries yet. Buyer inquiries will appear here as soon as they are sent.
            </div>
          ) : (
            <div className="card mt-4 overflow-hidden">
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Inquiry</th>
                      <th>Buyer</th>
                      <th>Dealers</th>
                      <th className="text-right">Quotes</th>
                      <th>Status</th>
                      <th>Sent</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentInquiries.map((inquiry) => (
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
                          <p className="mt-0.5 text-xs text-ink-soft">
                            {inquiry._count.items} {inquiry._count.items === 1 ? "item" : "items"}
                            {inquiry.awardedQuote
                              ? ` · awarded to ${inquiry.awardedQuote.dealer.name}`
                              : ""}
                          </p>
                        </td>
                        <td className="text-xs">
                          {inquiry.buyer.name}
                          {inquiry.buyer.company && (
                            <span className="block text-ink-soft">{inquiry.buyer.company}</span>
                          )}
                        </td>
                        <td className="text-center text-xs">{inquiry._count.recipients}</td>
                        <td className="text-right text-xs">{inquiry._count.quotes}</td>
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
                          <Link
                            href={`/inquiries/${inquiry.id}`}
                            className="link-ember text-xs"
                          >
                            Open →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
                Registered buyers
              </p>
              <p className="mt-1 font-laila text-2xl font-bold text-ink">{buyerCount}</p>
            </div>
            <div className="card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
                Dealer reviews
              </p>
              <p className="mt-1 font-laila text-2xl font-bold text-ink">{reviewCount}</p>
            </div>
            <div className="card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
                Quotes in play
              </p>
              <p className="mt-1 font-laila text-2xl font-bold text-ink">{submittedQuotes}</p>
            </div>
          </div>
        </section>

        <aside className="flex flex-col gap-5">
          <div className="card card-pad">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink">Dealer sync</h2>
              {latestSync && <StatusPill status={latestSync.status} />}
            </div>
            {latestSync ? (
              <>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{latestSync.message}</p>
                <dl className="mt-3 flex flex-col gap-2 text-[13px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-soft">Last run</dt>
                    <dd className="font-medium text-ink">
                      {formatDateTime(latestSync.startedAt)} ({formatRelative(latestSync.startedAt)})
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-soft">Triggered by</dt>
                    <dd className="font-medium text-ink">{latestSync.triggeredBy}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-soft">Created / updated</dt>
                    <dd className="font-medium text-ink">
                      {latestSync.created} / {latestSync.updated}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-soft">Deactivated / skipped</dt>
                    <dd className="font-medium text-ink">
                      {latestSync.deactivated} / {latestSync.skipped}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-soft">Total runs</dt>
                    <dd className="font-medium text-ink">{latestSyncCount}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="mt-2 text-sm text-ink-soft">No sync has run yet.</p>
            )}
            <Link href="/admin/sync" className="link-ember mt-3 inline-block text-sm">
              Open sync console →
            </Link>
          </div>

          <div className="card card-pad">
            <h2 className="text-lg font-semibold text-ink">Dealers by source</h2>
            <ul className="mt-3 flex flex-col gap-2.5 text-sm">
              {(["FIRMEXPO", "DEMO", "MANUAL"] as const).map((source) => (
                <li key={source} className="flex items-center justify-between gap-3">
                  <StatusPill status={source} />
                  <span className="font-semibold text-ink">{sourceCounts.get(source) ?? 0}</span>
                </li>
              ))}
            </ul>
            <Link href="/admin/dealers" className="link-ember mt-4 inline-block text-sm">
              Manage dealers →
            </Link>
          </div>

          <div className="card card-pad bg-[#fff8f0]">
            <h3 className="text-sm font-semibold text-ink">Admin quick guide</h3>
            <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-4 text-[13px] leading-relaxed text-ink-soft">
              <li>Prime Dealers are matched and notified first for every inquiry.</li>
              <li>Deactivating a dealer hides them from buyers and excludes them from matching.</li>
              <li>Draft products are hidden from the catalogue but kept for later publishing.</li>
              <li>Synced FirmExpo dealers are read-only for dealers themselves.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
