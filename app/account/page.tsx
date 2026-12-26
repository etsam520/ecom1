import type { Metadata } from "next";
import Link from "next/link";
import StatusPill from "@/components/StatusPill";
import { markBuyerNotificationsRead } from "@/app/actions/dealer";
import { requireRole } from "@/lib/auth";
import { formatCurrency, formatDate, formatRelative } from "@/lib/format";
import { getBuyerInquiries } from "@/lib/inquiries";
import { prisma } from "@/lib/prisma";
import { NOINDEX_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "My inquiries",
  description: "Track your FirmExpo Ecom inquiries, compare dealer quotes and manage your account.",
  robots: NOINDEX_ROBOTS,
};

export default async function AccountPage() {
  const user = await requireRole("BUYER", "/account");

  const [inquiries, notifications, unreadCount] = await Promise.all([
    getBuyerInquiries(user.id),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);

  const openCount = inquiries.filter((inquiry) => inquiry.status === "OPEN").length;
  const awardedCount = inquiries.filter((inquiry) => inquiry.status === "AWARDED").length;
  const totalQuotes = inquiries.reduce((sum, inquiry) => sum + inquiry._count.quotes, 0);
  const firstName = user.name.split(/\s+/)[0] || user.name;

  return (
    <div className="container-x py-10 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="kicker">Buyer account</span>
          <h1 className="display mt-3 text-[clamp(28px,3.4vw,42px)]">Welcome back, {firstName}</h1>
          <p className="lead mt-2">
            Track your inquiries, compare dealer quotes and make deals — all from one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/products" className="btn btn-primary">Start a new inquiry</Link>
          <Link href="/dealers" className="btn btn-outline">Browse dealers</Link>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { value: inquiries.length, label: "Inquiries sent" },
          { value: openCount, label: "Open for quotes" },
          { value: totalQuotes, label: "Quotes received" },
          { value: awardedCount, label: "Deals agreed" },
        ].map((stat) => (
          <div key={stat.label} className="card p-4 sm:p-5">
            <p className="font-laila text-3xl font-bold text-ink">{stat.value}</p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <section>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-ink">Your inquiries</h2>
            <span className="text-sm text-ink-soft">{inquiries.length} total</span>
          </div>

          {inquiries.length === 0 ? (
            <div className="card mt-4 flex flex-col items-center gap-3 px-6 py-14 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff1e3] text-2xl text-brand-deep">⇄</span>
              <h3 className="text-lg font-semibold text-ink">You have not sent an inquiry yet</h3>
              <p className="max-w-md text-sm leading-relaxed text-ink-soft">
                Add products to your inquiry list and send one request. Matching dealers — Prime
                Dealers first — will send you quotes to compare.
              </p>
              <Link href="/products" className="btn btn-primary mt-1">Browse products</Link>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-4">
              {inquiries.map((inquiry) => {
                const summary = inquiry.items
                  .slice(0, 2)
                  .map((item) => `${item.productName} × ${item.quantity.toLocaleString("en-US")} ${item.unit}`)
                  .join(" · ");
                const extra = inquiry.items.length > 2 ? ` +${inquiry.items.length - 2} more` : "";
                return (
                  <article key={inquiry.id} className="card p-5 transition-shadow hover:shadow-[0_18px_40px_-28px_rgba(23,34,46,0.35)]">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold tracking-wide text-ink-soft">{inquiry.reference}</span>
                          <StatusPill status={inquiry.status} />
                        </div>
                        <h3 className="mt-1.5 text-[17px] font-semibold leading-snug text-ink">
                          <Link href={`/inquiries/${inquiry.id}`} className="hover:text-brand-deep">
                            {inquiry.title}
                          </Link>
                        </h3>
                        <p className="mt-1 truncate text-sm text-ink-soft">
                          {summary}
                          {extra}
                        </p>
                        <p className="mt-1.5 text-xs text-ink-soft">
                          Sent {formatDate(inquiry.createdAt)} · {inquiry._count.recipients} dealers notified ·{" "}
                          <strong className="text-ink">{inquiry._count.quotes}</strong>{" "}
                          {inquiry._count.quotes === 1 ? "quote" : "quotes"}
                        </p>
                        {inquiry.awardedQuote && (
                          <p className="mt-2.5 inline-flex flex-wrap items-center gap-2 rounded-lg bg-[#e8f7ee] px-3 py-1.5 text-[13px] font-medium text-[#105c37]">
                            Deal agreed with {inquiry.awardedQuote.dealer.name} —{" "}
                            {formatCurrency(inquiry.awardedQuote.totalAmount, inquiry.awardedQuote.currency)}
                          </p>
                        )}
                      </div>
                      <Link href={`/inquiries/${inquiry.id}`} className="btn btn-primary btn-sm shrink-0">
                        {inquiry.status === "OPEN" ? "View quotes" : "View inquiry"}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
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
                <form action={markBuyerNotificationsRead}>
                  <button type="submit" className="text-xs font-semibold text-ink-soft underline-offset-2 hover:text-ink hover:underline">
                    Mark all read
                  </button>
                </form>
              )}
            </div>
            {notifications.length === 0 ? (
              <p className="mt-3 text-sm text-ink-soft">
                No notifications yet. We will let you know here (and by email) when dealers send
                quotes, decline, or message you.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {notifications.map((notification) => (
                  <li key={notification.id} className="rounded-xl border border-rule bg-paper p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] font-semibold leading-snug text-ink">
                        {!notification.readAt && (
                          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-brand align-middle" aria-label="Unread" />
                        )}
                        {notification.title}
                      </p>
                      <span className="shrink-0 text-[11px] text-ink-soft">{formatRelative(notification.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">{notification.body}</p>
                    {notification.link && (
                      <Link href={notification.link} className="link-ember mt-1.5 inline-block text-xs">
                        Open →
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card card-pad">
            <h2 className="text-lg font-semibold text-ink">Account details</h2>
            <dl className="mt-3 flex flex-col gap-2.5 text-sm">
              <div>
                <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Name</dt>
                <dd className="mt-0.5 font-medium text-ink">{user.name}</dd>
              </div>
              <div>
                <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Email</dt>
                <dd className="mt-0.5 break-all font-medium text-ink">{user.email}</dd>
              </div>
              {user.company && (
                <div>
                  <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Company</dt>
                  <dd className="mt-0.5 font-medium text-ink">{user.company}</dd>
                </div>
              )}
              {user.phone && (
                <div>
                  <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Phone</dt>
                  <dd className="mt-0.5 font-medium text-ink">{user.phone}</dd>
                </div>
              )}
              {user.country && (
                <div>
                  <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Country</dt>
                  <dd className="mt-0.5 font-medium text-ink">{user.country}</dd>
                </div>
              )}
            </dl>
            <p className="mt-4 rounded-xl bg-mist p-3 text-xs leading-relaxed text-ink-soft">
              Your email and phone are shared with a dealer only after you accept their quote. Until
              then, dealers see your name, company and delivery destination.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
