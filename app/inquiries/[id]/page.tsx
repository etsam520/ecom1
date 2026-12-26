import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import DealerAvatar from "@/components/DealerAvatar";
import Stars from "@/components/Stars";
import StatusPill from "@/components/StatusPill";
import AwardButton from "@/components/inquiry/AwardButton";
import CancelInquiryButton from "@/components/inquiry/CancelInquiryButton";
import MessageForm from "@/components/inquiry/MessageForm";
import ReviewForm from "@/components/inquiry/ReviewForm";
import { requireUser } from "@/lib/auth";
import { QUOTE_CONDITIONS } from "@/lib/catalog";
import { formatCurrency, formatDate, formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import { getInquiryForViewer, type InquiryDetail } from "@/lib/inquiries";
import { NOINDEX_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Inquiry",
  robots: NOINDEX_ROBOTS,
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type QuoteRow = InquiryDetail["quotes"][number];
type ItemRow = InquiryDetail["items"][number];

function conditionLabel(value: string): string {
  return QUOTE_CONDITIONS.find((condition) => condition.value === value)?.label ?? value;
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 pt-0.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">{label}</dt>
      <dd className="min-w-0 text-right text-[13px] font-medium text-ink">{children}</dd>
    </div>
  );
}

function QuoteCard({
  quote,
  inquiryId,
  inquiryStatus,
  canAward,
  itemsById,
}: {
  quote: QuoteRow;
  inquiryId: string;
  inquiryStatus: string;
  canAward: boolean;
  itemsById: Map<string, ItemRow>;
}) {
  const accepted = quote.status === "ACCEPTED";
  const rejected = quote.status === "REJECTED";
  const submitted = quote.status === "SUBMITTED";
  const updated =
    quote.updatedAt.getTime() - quote.createdAt.getTime() > 1000 ? quote.updatedAt : null;
  const amountLabel = formatCurrency(quote.totalAmount, quote.currency);

  const cardClass = accepted
    ? "card overflow-hidden border-[#8fd3aa] shadow-[0_18px_40px_-28px_rgba(21,115,71,0.45)]"
    : rejected
      ? "card overflow-hidden opacity-80"
      : "card overflow-hidden";
  const headerClass = accepted ? "border-[#bfe5cf] bg-[#f1faf5]" : "border-rule bg-mist/60";

  return (
    <article className={cardClass}>
      <div className={`border-b p-5 ${headerClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <DealerAvatar dealer={quote.dealer} className="h-12 w-12" textClassName="text-sm" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/dealers/${quote.dealer.id}`}
                  className="truncate text-[16px] font-semibold leading-snug text-ink hover:text-brand-deep"
                >
                  {quote.dealer.name}
                </Link>
                {quote.dealer.tier === "PRIME" && <StatusPill status="PRIME" />}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Stars rating={quote.dealer.ratingAvg} count={quote.dealer.ratingCount} showValue size={12} />
                <span className="text-xs text-ink-soft">·</span>
                <span className="font-mono text-[11px] font-semibold text-ink-soft">{quote.reference}</span>
              </div>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              Total for {quote.items.length} {quote.items.length === 1 ? "line" : "lines"}
            </p>
            <p className="font-laila text-[28px] font-bold leading-tight text-ink">{amountLabel}</p>
            <p className="text-[11px] text-ink-soft">{quote.currency}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-5">
        {accepted && (
          <div className="alert alert-success">
            You accepted this quote on {formatDateTime(updated ?? quote.createdAt)}. The dealer has
            your contact details and will contact you to finalise the order.
          </div>
        )}
        {rejected && (
          <p className="text-[13px] text-ink-soft">
            Not selected — you agreed a deal on another quote for this inquiry.
          </p>
        )}

        {quote.message && (
          <blockquote className="rounded-xl border-l-[3px] border-brand bg-[#fff8f0] px-4 py-3 text-sm leading-relaxed text-ink">
            <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.1em] text-brand-deep">
              Message from {quote.dealer.name}
            </span>
            <span className="whitespace-pre-line">{quote.message}</span>
          </blockquote>
        )}

        <dl className="grid gap-x-6 gap-y-3 rounded-xl border border-rule bg-paper p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Lead time</dt>
            <dd className="mt-0.5 font-semibold text-ink">
              {quote.leadTimeDays} {quote.leadTimeDays === 1 ? "day" : "days"}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Quote valid until</dt>
            <dd className="mt-0.5 font-semibold text-ink">
              {quote.validUntil ? formatDate(quote.validUntil) : "Not specified"}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Warranty</dt>
            <dd className="mt-0.5 font-semibold text-ink">
              {quote.warrantyMonths !== null
                ? `${quote.warrantyMonths} ${quote.warrantyMonths === 1 ? "month" : "months"}`
                : "Not specified"}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Payment terms</dt>
            <dd className="mt-0.5 text-[13px] text-ink">{quote.paymentTerms || "To be agreed with dealer"}</dd>
          </div>
          <div>
            <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Delivery terms</dt>
            <dd className="mt-0.5 text-[13px] text-ink">{quote.deliveryTerms || "To be agreed with dealer"}</dd>
          </div>
          <div>
            <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Submitted</dt>
            <dd className="mt-0.5 text-[13px] text-ink">
              {formatDateTime(quote.createdAt)}
              {updated && (
                <span className="block text-[11px] text-ink-soft">Revised {formatRelative(updated)}</span>
              )}
            </dd>
          </div>
        </dl>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Unit price</th>
                <th className="text-right">Line total</th>
                <th>Condition</th>
                <th>Availability</th>
                <th>Remark</th>
              </tr>
            </thead>
            <tbody>
              {quote.items.map((line) => {
                const item = itemsById.get(line.inquiryItemId);
                return (
                  <tr key={line.id}>
                    <td>
                      <span className="font-semibold text-ink">{item?.productName ?? "Product"}</span>
                      {item?.brand && <p className="mt-0.5 text-xs text-ink-soft">{item.brand}</p>}
                    </td>
                    <td className="whitespace-nowrap text-right">
                      {formatNumber(line.quantity)}{" "}
                      <span className="text-xs text-ink-soft">{item?.unit ?? "pcs"}</span>
                    </td>
                    <td className="whitespace-nowrap text-right">{formatCurrency(line.unitPrice, quote.currency)}</td>
                    <td className="whitespace-nowrap text-right font-semibold text-ink">
                      {formatCurrency(line.lineTotal, quote.currency)}
                    </td>
                    <td className="whitespace-nowrap">{conditionLabel(line.condition)}</td>
                    <td className="whitespace-nowrap">{line.availability || "On request"}</td>
                    <td className="max-w-[200px] text-xs text-ink-soft">{line.remark || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-4 border-t border-rule bg-paper p-5 sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-sm text-xs leading-relaxed text-ink-soft">
          {submitted && inquiryStatus === "OPEN" && (
            <>
              Prices are quoted in {quote.currency}. Confirm lead time, payment and shipping with the
              dealer by message before you accept.
            </>
          )}
          {accepted && "This is the agreed dealer for this inquiry."}
          {rejected && "This quote is kept for your records."}
        </p>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:max-w-md sm:items-end">
          <Link
            href={`/inquiries/${inquiryId}?thread=${quote.dealer.id}#messages`}
            className="btn btn-outline btn-sm self-start sm:self-end"
          >
            Message {quote.dealer.name}
          </Link>
          {canAward && (
            <div className="w-full">
              <AwardButton
                inquiryId={inquiryId}
                quoteId={quote.id}
                dealerName={quote.dealer.name}
                amountLabel={amountLabel}
              />
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default async function InquiryDetailPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/inquiries/${id}`);

  if (user.role === "DEALER") redirect("/dealer");

  const inquiry = await getInquiryForViewer(id, { id: user.id, role: user.role });
  if (!inquiry) notFound();

  const isOwner = user.id === inquiry.buyerId;
  const justCreated = isOwner && (sp.created === "1" || sp.created === "true");

  const recipients = inquiry.recipients;
  const activeQuotes = inquiry.quotes.filter((quote) => quote.status !== "WITHDRAWN");
  const itemsById = new Map(inquiry.items.map((item) => [item.id, item]));
  const hasTargets = inquiry.items.some((item) => item.targetPrice !== null);

  const awardedDealerId = inquiry.awardedQuote?.dealerId ?? null;
  const awardedRecipient = awardedDealerId
    ? recipients.find((recipient) => recipient.dealerId === awardedDealerId) ?? null
    : null;
  const awardedQuoteFull = inquiry.awardedQuoteId
    ? inquiry.quotes.find((quote) => quote.id === inquiry.awardedQuoteId) ?? null
    : null;
  const awardedDealer = awardedRecipient?.dealer ?? awardedQuoteFull?.dealer ?? null;

  const viewedCount = recipients.filter((recipient) => recipient.viewedAt !== null).length;
  const declinedCount = recipients.filter((recipient) => recipient.status === "DECLINED").length;

  const messageCountByDealer = new Map<string, number>();
  for (const message of inquiry.messages) {
    messageCountByDealer.set(message.dealerId, (messageCountByDealer.get(message.dealerId) ?? 0) + 1);
  }

  const threadParam = typeof sp.thread === "string" ? sp.thread : null;
  let threadDealerId: string | null = null;
  if (threadParam && recipients.some((recipient) => recipient.dealerId === threadParam)) {
    threadDealerId = threadParam;
  } else if (awardedDealer && recipients.some((recipient) => recipient.dealerId === awardedDealer.id)) {
    threadDealerId = awardedDealer.id;
  } else {
    for (let index = inquiry.messages.length - 1; index >= 0; index -= 1) {
      const candidate = inquiry.messages[index].dealerId;
      if (recipients.some((recipient) => recipient.dealerId === candidate)) {
        threadDealerId = candidate;
        break;
      }
    }
    if (!threadDealerId) threadDealerId = recipients[0]?.dealerId ?? null;
  }

  const threadDealer = threadDealerId
    ? recipients.find((recipient) => recipient.dealerId === threadDealerId)?.dealer ?? null
    : null;
  const threadMessages = threadDealerId
    ? inquiry.messages.filter((message) => message.dealerId === threadDealerId)
    : [];
  const canMessage =
    isOwner &&
    threadDealer !== null &&
    (inquiry.status === "OPEN" || awardedDealer?.id === threadDealer.id);

  const awardedReview =
    awardedDealer && inquiry.status === "AWARDED"
      ? inquiry.reviews.find((review) => review.dealerId === awardedDealer.id) ?? null
      : null;
  const canReview = isOwner && inquiry.status === "AWARDED" && awardedDealer !== null && !awardedReview;
  const isRequirementOnly = inquiry.items.length > 0 && inquiry.items.every((item) => !item.productId);
  const backHref = isOwner ? "/account" : "/admin/inquiries";

  return (
    <div className="container-x py-8 sm:py-10">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft" aria-label="Breadcrumb">
        <Link href={backHref} className="hover:text-ink">
          {isOwner ? "My inquiries" : "All inquiries"}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-mono font-semibold text-ink">{inquiry.reference}</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={inquiry.status} />
            <span className="text-xs text-ink-soft">Sent {formatDateTime(inquiry.createdAt)}</span>
          </div>
          <h1 className="display mt-3 text-[clamp(26px,3.2vw,38px)] leading-tight">{inquiry.title}</h1>
          <p className="mt-2 text-sm text-ink-soft">
            <strong className="text-ink">{inquiry.items.length}</strong>{" "}
            {inquiry.items.length === 1 ? "item" : "items"} ·{" "}
            <strong className="text-ink">{recipients.length}</strong>{" "}
            {recipients.length === 1 ? "dealer" : "dealers"} notified ·{" "}
            <strong className="text-ink">{activeQuotes.length}</strong>{" "}
            {activeQuotes.length === 1 ? "quote" : "quotes"} received
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          {isOwner && inquiry.status === "OPEN" && <CancelInquiryButton inquiryId={inquiry.id} />}
          <Link href={backHref} className="btn btn-outline btn-sm">
            ← Back to {isOwner ? "my inquiries" : "inquiries"}
          </Link>
        </div>
      </div>

      {justCreated && (
        <div className="alert alert-success mt-6">
          <strong>Inquiry {inquiry.reference} sent.</strong> We notified {recipients.length} matching{" "}
          {recipients.length === 1 ? "dealer" : "dealers"} — Prime Dealers first. Quotes will appear
          on this page as they arrive, and we will notify you by email too.
        </div>
      )}

      {!isOwner && (
        <div className="alert alert-info mt-6">
          You are viewing this inquiry as an administrator. Only the buyer can accept quotes,
          cancel, message dealers or leave a review.
        </div>
      )}

      {inquiry.status === "AWARDED" && awardedDealer && awardedQuoteFull && (
        <section className="mt-6 rounded-2xl border border-[#8fd3aa] bg-[#f1faf5] p-5">
          <div className="flex flex-wrap items-start gap-4">
            <span
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#157347] text-white"
              aria-hidden="true"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#105c37]">Deal agreed</p>
              <h2 className="mt-1 text-lg font-semibold text-ink">
                {awardedDealer.name} · {formatCurrency(awardedQuoteFull.totalAmount, awardedQuoteFull.currency)}
              </h2>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-soft">
                You accepted quote {awardedQuoteFull.reference}
                {inquiry.closedAt ? ` on ${formatDate(inquiry.closedAt)}` : ""}. {awardedDealer.name}{" "}
                has been notified and will contact you to finalise payment, shipping and delivery.
                FirmExpo Ecom does not take payment and adds no commission.
              </p>
              {isOwner && (
                <dl className="mt-4 grid gap-3 border-t border-[#bfe5cf] pt-4 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Contact</dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {awardedDealer.contactName || "Dealer team"}
                      {awardedDealer.contactRole && (
                        <span className="block text-xs font-normal text-ink-soft">{awardedDealer.contactRole}</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Email</dt>
                    <dd className="mt-0.5">
                      <a href={`mailto:${awardedDealer.email}`} className="link-ember break-all">
                        {awardedDealer.email}
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Phone</dt>
                    <dd className="mt-0.5 font-medium text-ink">
                      {awardedDealer.phone ? (
                        <a href={`tel:${awardedDealer.phone}`} className="hover:text-brand-deep">
                          {awardedDealer.phone}
                        </a>
                      ) : (
                        "Not provided"
                      )}
                    </dd>
                  </div>
                </dl>
              )}
            </div>
          </div>
        </section>
      )}

      {inquiry.status === "CANCELLED" && (
        <div className="alert alert-info mt-6">
          This inquiry was cancelled{inquiry.closedAt ? ` on ${formatDate(inquiry.closedAt)}` : ""}. Dealers
          can no longer send quotes and any quotes received are no longer active.
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <main className="min-w-0">
          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4">
              <h2 className="text-lg font-semibold text-ink">
                {isRequirementOnly ? "Requirement details" : "Requested products"}
              </h2>
              <span className="text-xs text-ink-soft">
                {inquiry.items.length} {inquiry.items.length === 1 ? "line" : "lines"} · delivery to{" "}
                {inquiry.destinationCity}, {inquiry.destinationCountry}
              </span>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{isRequirementOnly ? "Requirement" : "Product"}</th>
                    <th className="text-right">Quantity</th>
                    {hasTargets && <th className="text-right">Target unit price</th>}
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {inquiry.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        {item.productId && item.productSlug ? (
                          <Link
                            href={`/products/${item.productSlug}`}
                            className="font-semibold text-ink hover:text-brand-deep"
                          >
                            {item.productName}
                          </Link>
                        ) : (
                          <p className="font-semibold text-ink">{item.productName}</p>
                        )}
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {item.brand ? `${item.brand} · ` : ""}
                          {item.category}
                        </p>
                      </td>
                      <td className="whitespace-nowrap text-right font-semibold text-ink">
                        {formatNumber(item.quantity)}{" "}
                        <span className="text-xs font-normal text-ink-soft">{item.unit}</span>
                      </td>
                      {hasTargets && (
                        <td className="whitespace-nowrap text-right">
                          {item.targetPrice !== null ? formatNumber(item.targetPrice) : "—"}
                        </td>
                      )}
                      <td className="max-w-[240px] text-xs text-ink-soft">{item.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-8">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-xl font-semibold text-ink">
                  Dealer quotes{" "}
                  {activeQuotes.length > 0 && (
                    <span className="font-normal text-ink-soft">({activeQuotes.length})</span>
                  )}
                </h2>
                <p className="mt-1 text-sm text-ink-soft">
                  Compare totals, lead times and terms — then accept the offer that suits you best.
                </p>
              </div>
              {activeQuotes.length > 1 && (
                <span className="text-xs text-ink-soft">
                  Sorted by lowest total · each quote states its own currency
                </span>
              )}
            </div>

            {activeQuotes.length === 0 ? (
              inquiry.status === "OPEN" ? (
                <div className="card mt-4 p-6">
                  <div className="flex items-start gap-3.5">
                    <span
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fff1e3] text-brand-deep"
                      aria-hidden="true"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7.5V12l3 2" />
                      </svg>
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[17px] font-semibold text-ink">Waiting for dealer quotes</h3>
                      <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                        Your request is with {recipients.length} matching{" "}
                        {recipients.length === 1 ? "dealer" : "dealers"} — Prime Dealers first. Most
                        dealers respond within 1–3 business days. You will get an in-app and email
                        notification each time a quote arrives.
                      </p>
                      <div className="mt-4 grid grid-cols-3 gap-3">
                        <div className="rounded-xl bg-mist px-3 py-2.5">
                          <p className="font-laila text-xl font-bold text-ink">{recipients.length}</p>
                          <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-ink-soft">Notified</p>
                        </div>
                        <div className="rounded-xl bg-mist px-3 py-2.5">
                          <p className="font-laila text-xl font-bold text-ink">{viewedCount}</p>
                          <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-ink-soft">Viewed</p>
                        </div>
                        <div className="rounded-xl bg-mist px-3 py-2.5">
                          <p className="font-laila text-xl font-bold text-ink">{declinedCount}</p>
                          <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-ink-soft">Declined</p>
                        </div>
                      </div>
                      <p className="mt-4 text-xs text-ink-soft">
                        In the meantime, you can message any notified dealer below to clarify
                        specifications or delivery requirements.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="card mt-4 p-6 text-sm text-ink-soft">
                  No active quotes on this inquiry.
                </div>
              )
            ) : (
              <div className="mt-4 flex flex-col gap-5">
                {activeQuotes.map((quote) => (
                  <QuoteCard
                    key={quote.id}
                    quote={quote}
                    inquiryId={inquiry.id}
                    inquiryStatus={inquiry.status}
                    canAward={isOwner && inquiry.status === "OPEN" && quote.status === "SUBMITTED"}
                    itemsById={itemsById}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="card mt-8 overflow-hidden">
            <div className="border-b border-rule px-5 py-4">
              <h2 className="text-lg font-semibold text-ink">
                Dealers notified <span className="font-normal text-ink-soft">({recipients.length})</span>
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                Matching dealers were notified Prime first.{" "}
                {isOwner
                  ? "Until you accept a quote, dealers only see your name, company and delivery destination."
                  : "Buyer contact details stay hidden from dealers until a quote is accepted."}
              </p>
            </div>
            {recipients.length === 0 ? (
              <p className="px-5 py-5 text-sm text-ink-soft">No dealers were invited to this inquiry.</p>
            ) : (
              <ul className="divide-y divide-rule">
                {recipients.map((recipient) => (
                  <li key={recipient.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                    <DealerAvatar
                      dealer={recipient.dealer}
                      className="h-10 w-10"
                      textClassName="text-xs"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/dealers/${recipient.dealer.id}`}
                          className="truncate text-sm font-semibold text-ink hover:text-brand-deep"
                        >
                          {recipient.dealer.name}
                        </Link>
                        {recipient.dealer.tier === "PRIME" && <StatusPill status="PRIME" />}
                      </div>
                      <p className="mt-0.5 text-xs text-ink-soft">
                        Notified {formatDateTime(recipient.notifiedAt)}
                        {recipient.viewedAt ? ` · viewed ${formatRelative(recipient.viewedAt)}` : ""}
                        {recipient.respondedAt ? ` · responded ${formatRelative(recipient.respondedAt)}` : ""}
                      </p>
                    </div>
                    <StatusPill status={recipient.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section id="messages" className="card mt-8 scroll-mt-24 overflow-hidden">
            <div className="border-b border-rule px-5 py-4">
              <h2 className="text-lg font-semibold text-ink">Messages</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                Ask dealers about specifications, lead times or terms. Each conversation is private
                between you and that dealer.
              </p>
            </div>

            {threadDealer ? (
              <>
                <div className="flex flex-wrap gap-2 border-b border-rule bg-mist/50 px-5 py-3">
                  {recipients.map((recipient) => {
                    const active = recipient.dealerId === threadDealer.id;
                    const count = messageCountByDealer.get(recipient.dealerId) ?? 0;
                    const isAwarded = awardedDealer?.id === recipient.dealerId;
                    return (
                      <Link
                        key={recipient.id}
                        href={`/inquiries/${inquiry.id}?thread=${recipient.dealerId}#messages`}
                        aria-current={active ? "true" : undefined}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? "border-ink bg-ink text-white"
                            : "border-rule bg-white text-ink hover:border-ink/40"
                        }`}
                      >
                        {recipient.dealer.name}
                        {isAwarded && (
                          <span className={active ? "text-[#8fd3aa]" : "text-[#157347]"} aria-label="Agreed dealer">
                            ★
                          </span>
                        )}
                        {count > 0 && (
                          <span className={active ? "text-white/70" : "text-ink-soft"}>({count})</span>
                        )}
                      </Link>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-3 px-5 py-5">
                  {threadMessages.length === 0 ? (
                    <p className="rounded-xl bg-mist px-4 py-6 text-center text-sm text-ink-soft">
                      No messages with {threadDealer.name} yet.
                      {canMessage ? " Start the conversation below." : ""}
                    </p>
                  ) : (
                    threadMessages.map((message) => {
                      const fromBuyer = message.senderRole === "BUYER";
                      return (
                        <div
                          key={message.id}
                          className={`flex ${fromBuyer ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                              fromBuyer
                                ? "rounded-br-md bg-ink text-white"
                                : "rounded-bl-md border border-rule bg-paper text-ink"
                            }`}
                          >
                            <p
                              className={`mb-1 text-[11px] font-semibold ${
                                fromBuyer ? "text-white/70" : "text-ink-soft"
                              }`}
                            >
                              {fromBuyer ? "You" : message.sender.name} ·{" "}
                              {formatDateTime(message.createdAt)}
                            </p>
                            <p className="whitespace-pre-line break-words">{message.body}</p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {canMessage && (
                  <div className="border-t border-rule bg-mist/40 px-5 py-4">
                    <MessageForm
                      inquiryId={inquiry.id}
                      dealerId={threadDealer.id}
                      surface="buyer"
                      placeholder={`Message ${threadDealer.name}…`}
                      hint={
                        inquiry.status === "OPEN"
                          ? "The dealer is notified in-app and by email."
                          : "Deal agreed — keep coordinating with your chosen dealer here."
                      }
                    />
                  </div>
                )}
                {!canMessage && isOwner && inquiry.status !== "OPEN" && (
                  <div className="border-t border-rule px-5 py-3.5 text-xs text-ink-soft">
                    Messaging with {threadDealer.name} is closed because this inquiry is no longer
                    open. You can still message your agreed dealer.
                  </div>
                )}
              </>
            ) : (
              <p className="px-5 py-6 text-sm text-ink-soft">
                No dealers were invited to this inquiry, so there is no one to message.
              </p>
            )}
          </section>

          {awardedDealer && inquiry.status === "AWARDED" && (
            <section className="card mt-8 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-ink">Rate {awardedDealer.name}</h2>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    Your review appears on the dealer&apos;s public profile and helps other buyers.
                  </p>
                </div>
                <Link href={`/dealers/${awardedDealer.id}`} className="link-ember text-sm">
                  View public profile →
                </Link>
              </div>

              {awardedReview ? (
                <div className="mt-4 rounded-xl border border-rule bg-paper p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars rating={awardedReview.rating} showValue size={14} />
                    <span className="text-xs text-ink-soft">
                      Published {formatDate(awardedReview.createdAt)}
                    </span>
                  </div>
                  {awardedReview.title && (
                    <p className="mt-2 font-semibold text-ink">{awardedReview.title}</p>
                  )}
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                    {awardedReview.comment}
                  </p>
                </div>
              ) : canReview ? (
                <ReviewForm
                  inquiryId={inquiry.id}
                  dealerId={awardedDealer.id}
                  dealerName={awardedDealer.name}
                />
              ) : (
                <p className="mt-3 text-sm text-ink-soft">
                  The buyer has not reviewed this dealer yet.
                </p>
              )}
            </section>
          )}
        </main>

        <aside className="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start">
          <div className="card card-pad">
            <h2 className="text-lg font-semibold text-ink">Inquiry summary</h2>
            <dl className="mt-4 flex flex-col gap-3">
              <DetailRow label="Status">
                <StatusPill status={inquiry.status} />
              </DetailRow>
              <DetailRow label="Reference">
                <span className="font-mono">{inquiry.reference}</span>
              </DetailRow>
              <DetailRow label="Sent">{formatDateTime(inquiry.createdAt)}</DetailRow>
              <DetailRow label="Delivery to">
                {inquiry.destinationCity}, {inquiry.destinationCountry}
              </DetailRow>
              <DetailRow label="Required by">
                {inquiry.requiredBy ? formatDate(inquiry.requiredBy) : "Flexible"}
              </DetailRow>
              {inquiry.budget && <DetailRow label="Budget">{inquiry.budget}</DetailRow>}
              <DetailRow label="Buyer">
                {inquiry.buyer.name}
                {inquiry.buyer.company ? (
                  <span className="block text-xs font-normal text-ink-soft">{inquiry.buyer.company}</span>
                ) : null}
              </DetailRow>
              {isOwner && (
                <DetailRow label="Your contact">
                  <span className="break-all">{inquiry.buyer.email}</span>
                  {inquiry.buyer.phone && (
                    <span className="block text-xs font-normal text-ink-soft">{inquiry.buyer.phone}</span>
                  )}
                </DetailRow>
              )}
            </dl>
            {inquiry.notes && (
              <div className="mt-4 rounded-xl bg-mist p-3.5">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">
                  Notes for dealers
                </p>
                <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-ink">
                  {inquiry.notes}
                </p>
              </div>
            )}
          </div>

          <div className="card card-pad bg-[#fff8f0]">
            <h3 className="text-sm font-semibold text-ink">How the deal works</h3>
            <ol className="mt-2.5 flex list-decimal flex-col gap-1.5 pl-4 text-[13px] leading-relaxed text-ink-soft">
              <li>Matching dealers review your request and send itemised quotes.</li>
              <li>Compare offers and message dealers with any questions.</li>
              <li>
                Accept one quote — that dealer receives your contact details and finalises the
                order directly with you.
              </li>
            </ol>
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">
              FirmExpo Ecom never takes payment and adds no commission to the agreed price.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
