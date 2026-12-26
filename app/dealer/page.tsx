import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Stars from "@/components/Stars";
import StatusPill from "@/components/StatusPill";
import { markDealerNotificationsRead } from "@/app/actions/dealer";
import { requireRole } from "@/lib/auth";
import { formatDate, formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import { getDealerRfqList } from "@/lib/inquiries";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Dealer portal",
  description: "Review matched quote requests, send quotes and manage your FirmExpo Ecom dealer profile.",
};

export default async function DealerOverviewPage() {
  const user = await requireRole("DEALER", "/dealer");
  if (!user.dealerId) redirect("/login");
  const dealerId = user.dealerId;

  const [rfqs, notifications, unreadCount, dealer, reviews] = await Promise.all([
    getDealerRfqList(dealerId),
    prisma.notification.findMany({
      where: { dealerId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.notification.count({ where: { dealerId, readAt: null } }),
    prisma.dealer.findUnique({
      where: { id: dealerId },
      select: { name: true, tier: true, ratingAvg: true, ratingCount: true, source: true },
    }),
    prisma.dealerReview.findMany({
      where: { dealerId },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: {
        buyer: { select: { name: true } },
        inquiry: { select: { reference: true } },
      },
    }),
  ]);

  if (!dealer) redirect("/login");

  const awaiting = rfqs.filter(
    (rfq) =>
      rfq.inquiry.status === "OPEN" && (rfq.status === "NOTIFIED" || rfq.status === "VIEWED"),
  );
  const submittedCount = rfqs.filter((rfq) => rfq.quote?.status === "SUBMITTED").length;
  const wonCount = rfqs.filter((rfq) => rfq.quote?.status === "ACCEPTED").length;
  const firstName = user.name.split(/\s+/)[0] || user.name;

  const stats = [
    { value: awaiting.length, label: "Awaiting your quote", highlight: awaiting.length > 0 },
    { value: submittedCount, label: "Quotes in play" },
    { value: wonCount, label: "Deals won" },
    {
      value: dealer.ratingAvg > 0 ? dealer.ratingAvg.toFixed(1) : "—",
      label: `Rating (${dealer.ratingCount} ${dealer.ratingCount === 1 ? "review" : "reviews"})`,
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[clamp(26px,3vw,36px)]">Hello, {firstName}</h1>
          <p className="lead mt-2">
            {awaiting.length > 0
              ? `You have ${awaiting.length} quote ${awaiting.length === 1 ? "request" : "requests"} waiting for a response.`
              : "You are all caught up — new matching requests will appear here."}
          </p>
        </div>
        <Link href="/dealer/rfqs" className="btn btn-primary">
          View all quote requests
        </Link>
      </div>

      {dealer.tier === "PRIME" ? (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-[#f3d5ba] bg-[#fff8f0] px-5 py-3.5">
          <StatusPill status="PRIME" />
          <p className="text-sm leading-relaxed text-ink">
            <strong>Prime Dealer.</strong> Your dealership is prioritised in matching and notified
            first whenever a buyer requests products in your categories.
          </p>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-rule bg-white px-5 py-3.5">
          <StatusPill status="STANDARD" />
          <p className="text-sm leading-relaxed text-ink-soft">
            <strong className="text-ink">Listed Dealer.</strong> Prime Dealers are notified first for
            every matching inquiry and carry a Prime badge on their profile.{" "}
            <a href="mailto:community@firmexpo.com" className="link-ember">
              Contact us to upgrade
            </a>
            .
          </p>
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card p-4 sm:p-5">
            <p
              className={`font-laila text-3xl font-bold ${
                stat.highlight ? "text-brand-deep" : "text-ink"
              }`}
            >
              {stat.value}
            </p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-ink">Requests awaiting your quote</h2>
            <span className="text-sm text-ink-soft">{awaiting.length} open</span>
          </div>

          {awaiting.length === 0 ? (
            <div className="card mt-4 flex flex-col items-center gap-3 px-6 py-12 text-center">
              <span
                className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff1e3] text-brand-deep"
                aria-hidden="true"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 5h16v14H4z" />
                  <path d="M8 9h8M8 13h5" />
                </svg>
              </span>
              <h3 className="text-lg font-semibold text-ink">No requests waiting right now</h3>
              <p className="max-w-md text-sm leading-relaxed text-ink-soft">
                We automatically notify you when a buyer requests products that match your
                categories and brands — Prime Dealers first. Keep your profile and product lines
                up to date so you are matched accurately.
              </p>
              <Link href="/dealer/profile" className="btn btn-outline btn-sm mt-1">
                Review your profile
              </Link>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-4">
              {awaiting.slice(0, 5).map((rfq) => {
                const summary = rfq.inquiry.items
                  .slice(0, 2)
                  .map(
                    (item) =>
                      `${item.productName} × ${formatNumber(item.quantity)} ${item.unit}`,
                  )
                  .join(" · ");
                const extra =
                  rfq.inquiry.items.length > 2
                    ? ` +${rfq.inquiry.items.length - 2} more`
                    : "";
                return (
                  <article key={rfq.id} className="card p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold tracking-wide text-ink-soft">
                            {rfq.inquiry.reference}
                          </span>
                          <StatusPill status={rfq.status} />
                          <span className="text-xs text-ink-soft">
                            Received {formatRelative(rfq.notifiedAt)}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-[17px] font-semibold leading-snug text-ink">
                          <Link
                            href={`/dealer/rfqs/${rfq.inquiryId}`}
                            className="hover:text-brand-deep"
                          >
                            {rfq.inquiry.title}
                          </Link>
                        </h3>
                        <p className="mt-1 text-sm text-ink-soft">
                          {summary}
                          {extra}
                        </p>
                        <p className="mt-1.5 text-xs text-ink-soft">
                          Buyer: {rfq.inquiry.buyer.name}
                          {rfq.inquiry.buyer.company ? ` (${rfq.inquiry.buyer.company})` : ""}
                          {rfq.inquiry.buyer.country ? ` · ${rfq.inquiry.buyer.country}` : ""}
                        </p>
                      </div>
                      <Link
                        href={`/dealer/rfqs/${rfq.inquiryId}`}
                        className="btn btn-primary btn-sm shrink-0"
                      >
                        Send a quote
                      </Link>
                    </div>
                  </article>
                );
              })}
              {awaiting.length > 5 && (
                <Link href="/dealer/rfqs" className="link-ember text-sm">
                  View all {awaiting.length} requests awaiting a quote →
                </Link>
              )}
            </div>
          )}

          <div className="mt-8">
            <h2 className="text-xl font-semibold text-ink">Latest quote requests</h2>
            {rfqs.length === 0 ? (
              <p className="mt-3 text-sm text-ink-soft">
                Quote requests matched to your product lines will be listed here.
              </p>
            ) : (
              <div className="card mt-4 overflow-hidden">
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Request</th>
                        <th>Buyer</th>
                        <th>Received</th>
                        <th>Status</th>
                        <th className="text-right">Your quote</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {rfqs.slice(0, 6).map((rfq) => (
                        <tr key={rfq.id}>
                          <td>
                            <Link
                              href={`/dealer/rfqs/${rfq.inquiryId}`}
                              className="font-semibold text-ink hover:text-brand-deep"
                            >
                              {rfq.inquiry.title}
                            </Link>
                            <p className="mt-0.5 font-mono text-[11px] text-ink-soft">
                              {rfq.inquiry.reference}
                            </p>
                          </td>
                          <td className="text-xs">
                            {rfq.inquiry.buyer.name}
                            {rfq.inquiry.buyer.company && (
                              <span className="block text-ink-soft">{rfq.inquiry.buyer.company}</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap text-xs">{formatDate(rfq.notifiedAt)}</td>
                          <td>
                            <StatusPill status={rfq.status} />
                          </td>
                          <td className="whitespace-nowrap text-right text-xs">
                            {rfq.quote ? (
                              <>
                                <span className="font-semibold text-ink">
                                  {rfq.quote.reference}
                                </span>
                                <span className="block text-ink-soft">
                                  {rfq.quote.leadTimeDays}-day lead time
                                </span>
                              </>
                            ) : (
                              <span className="text-ink-soft">Not quoted yet</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap text-right">
                            <Link
                              href={`/dealer/rfqs/${rfq.inquiryId}`}
                              className="link-ember text-xs"
                            >
                              {rfq.quote && rfq.status === "QUOTED" ? "View / revise →" : "Open →"}
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>

        <aside className="flex flex-col gap-5">
          <div className="card card-pad">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink">
                Notifications{" "}
                {unreadCount > 0 && (
                  <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 align-middle text-[11px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </h2>
              {unreadCount > 0 && (
                <form action={markDealerNotificationsRead}>
                  <button
                    type="submit"
                    className="text-xs font-semibold text-ink-soft underline-offset-2 hover:text-ink hover:underline"
                  >
                    Mark all read
                  </button>
                </form>
              )}
            </div>
            {notifications.length === 0 ? (
              <p className="mt-3 text-sm text-ink-soft">
                No notifications yet. New quote requests, buyer messages, deal decisions and reviews
                will appear here.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {notifications.map((notification) => (
                  <li key={notification.id} className="rounded-xl border border-rule bg-paper p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] font-semibold leading-snug text-ink">
                        {!notification.readAt && (
                          <span
                            className="mr-1.5 inline-block h-2 w-2 rounded-full bg-brand align-middle"
                            aria-label="Unread"
                          />
                        )}
                        {notification.title}
                      </p>
                      <span className="shrink-0 text-[11px] text-ink-soft">
                        {formatRelative(notification.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                      {notification.body}
                    </p>
                    {notification.link && (
                      <Link
                        href={notification.link}
                        className="link-ember mt-1.5 inline-block text-xs"
                      >
                        Open →
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card card-pad">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-ink">Recent reviews</h2>
              {dealer.ratingCount > 0 && (
                <Stars rating={dealer.ratingAvg} count={dealer.ratingCount} showValue size={13} />
              )}
            </div>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                No reviews yet. Buyers can review you after accepting one of your quotes — good
                reviews build trust and win more inquiries.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {reviews.map((review) => (
                  <li key={review.id} className="rounded-xl border border-rule bg-paper p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Stars rating={review.rating} size={13} showValue />
                      <span className="text-[11px] text-ink-soft">{formatDate(review.createdAt)}</span>
                    </div>
                    {review.title && (
                      <p className="mt-1.5 text-[13px] font-semibold text-ink">{review.title}</p>
                    )}
                    <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-ink-soft">
                      {review.comment}
                    </p>
                    <p className="mt-1.5 text-[11px] text-ink-soft">
                      {review.buyer.name}
                      {review.inquiry ? ` · ${review.inquiry.reference}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs text-ink-soft">
              Last activity check {formatDateTime(new Date())}. Keep your profile current so buyers
              see accurate contact details and product lines.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
