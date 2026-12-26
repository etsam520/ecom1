import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import StatusPill from "@/components/StatusPill";
import Stars from "@/components/Stars";
import DeclineRfqButton from "@/components/dealer/DeclineRfqButton";
import QuoteForm, {
  type QuoteFormInitial,
  type QuoteFormItem,
} from "@/components/dealer/QuoteForm";
import MessageForm from "@/components/inquiry/MessageForm";
import { requireRole } from "@/lib/auth";
import { QUOTE_CONDITIONS } from "@/lib/catalog";
import { formatCurrency, formatDate, formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import { getDealerRfq, markRfqViewed } from "@/lib/inquiries";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Quote request",
};

type PageProps = {
  params: Promise<{ id: string }>;
};

function conditionLabel(value: string): string {
  return QUOTE_CONDITIONS.find((condition) => condition.value === value)?.label ?? value;
}

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 pt-0.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">
        {label}
      </dt>
      <dd className="min-w-0 text-right text-[13px] font-medium text-ink">{children}</dd>
    </div>
  );
}

export default async function DealerRfqDetailPage({ params }: PageProps) {
  const { id } = await params;
  const user = await requireRole("DEALER", `/dealer/rfqs/${id}`);
  if (!user.dealerId) redirect("/login");
  const dealerId = user.dealerId;

  const recipient = await getDealerRfq(dealerId, id);
  if (!recipient) notFound();

  if (recipient.status === "NOTIFIED") {
    await markRfqViewed(id, dealerId);
  }
  const displayStatus = recipient.status === "NOTIFIED" ? "VIEWED" : recipient.status;

  const [quote, messages, review] = await Promise.all([
    prisma.quote.findUnique({
      where: { inquiryId_dealerId: { inquiryId: id, dealerId } },
      include: { items: true },
    }),
    prisma.message.findMany({
      where: { inquiryId: id, dealerId },
      orderBy: { createdAt: "asc" },
      include: { sender: { select: { name: true, role: true } } },
    }),
    prisma.dealerReview.findFirst({ where: { inquiryId: id, dealerId } }),
  ]);

  const { inquiry } = recipient;
  const buyer = inquiry.buyer;
  const isOpen = inquiry.status === "OPEN";
  const awarded = inquiry.status === "AWARDED" && inquiry.awardedQuote?.dealerId === dealerId;
  const awardedToOther = inquiry.status === "AWARDED" && inquiry.awardedQuote?.dealerId !== dealerId;
  const cancelled = inquiry.status === "CANCELLED";
  const canMessage = isOpen || awarded;
  const canDecline = isOpen && displayStatus !== "DECLINED";
  const quoteAccepted = quote?.status === "ACCEPTED";
  const quoteSubmitted = quote?.status === "SUBMITTED";

  const itemsById = new Map(inquiry.items.map((item) => [item.id, item]));

  const formItems: QuoteFormItem[] = inquiry.items.map((item) => ({
    id: item.id,
    productName: item.productName,
    brand: item.brand,
    category: item.category,
    quantity: item.quantity,
    unit: item.unit,
    notes: item.notes,
  }));

  const initial: QuoteFormInitial | null = quote
    ? {
        currency: quote.currency,
        leadTimeDays: quote.leadTimeDays,
        validUntil: quote.validUntil ? quote.validUntil.toISOString().slice(0, 10) : "",
        paymentTerms: quote.paymentTerms,
        deliveryTerms: quote.deliveryTerms,
        warrantyMonths: quote.warrantyMonths,
        message: quote.message,
        items: quote.items.map((line) => ({
          inquiryItemId: line.inquiryItemId,
          unitPrice: line.unitPrice,
          availability: line.availability,
          condition: line.condition,
          remark: line.remark,
        })),
      }
    : null;

  const isRequirementOnly = inquiry.items.length > 0 && inquiry.items.every((item) => !item.productId);

  return (
    <div>
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft" aria-label="Breadcrumb">
        <Link href="/dealer/rfqs" className="hover:text-ink">
          Quote requests
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-mono font-semibold text-ink">{inquiry.reference}</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={displayStatus} />
            {quote && <StatusPill status={quote.status} />}
            <span className="text-xs text-ink-soft">
              Received {formatDateTime(recipient.notifiedAt)}
            </span>
          </div>
          <h1 className="display mt-3 text-[clamp(26px,3.2vw,38px)] leading-tight">
            {inquiry.title}
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            <strong className="text-ink">{inquiry.items.length}</strong>{" "}
            {inquiry.items.length === 1 ? "item" : "items"} requested · delivery to{" "}
            <strong className="text-ink">
              {inquiry.destinationCity}, {inquiry.destinationCountry}
            </strong>{" "}
            · buyer {buyer.name}
            {buyer.company ? ` (${buyer.company})` : ""}
          </p>
        </div>
        <Link href="/dealer/rfqs" className="btn btn-outline btn-sm">
          ← All quote requests
        </Link>
      </div>

      {awarded && quote && (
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
              <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#105c37]">
                Deal agreed — you won this inquiry
              </p>
              <h2 className="mt-1 text-lg font-semibold text-ink">
                Your quote {quote.reference} was accepted ·{" "}
                {formatCurrency(quote.totalAmount, quote.currency)}
              </h2>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-soft">
                {buyer.name}
                {buyer.company ? ` (${buyer.company})` : ""} accepted your quote
                {inquiry.closedAt ? ` on ${formatDate(inquiry.closedAt)}` : ""}. Contact the buyer
                now to confirm the order, payment and shipping. FirmExpo Ecom does not take payment
                or add commission.
              </p>
              <div className="mt-4 grid gap-3 border-t border-[#bfe5cf] pt-4 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Buyer</p>
                  <p className="mt-0.5 font-medium text-ink">{buyer.name}</p>
                  {buyer.company && (
                    <p className="text-xs text-ink-soft">{buyer.company}</p>
                  )}
                </div>
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Email</p>
                  <p className="mt-0.5">
                    <a href={`mailto:${buyer.email}`} className="link-ember break-all">
                      {buyer.email}
                    </a>
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Phone</p>
                  <p className="mt-0.5 font-medium text-ink">
                    {buyer.phone ? (
                      <a href={`tel:${buyer.phone}`} className="hover:text-brand-deep">
                        {buyer.phone}
                      </a>
                    ) : (
                      "Not provided"
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {awardedToOther && (
        <div className="alert alert-info mt-6">
          This inquiry was awarded to another dealer.
          {quote?.status === "REJECTED" && (
            <> Your quote {quote.reference} was not selected.</>
          )}{" "}
          Thank you for quoting — we will keep sending you matching quote requests.
        </div>
      )}

      {cancelled && (
        <div className="alert alert-info mt-6">
          The buyer cancelled this inquiry
          {inquiry.closedAt ? ` on ${formatDate(inquiry.closedAt)}` : ""}. It is no longer open for
          quotes.
        </div>
      )}

      {isOpen && displayStatus === "DECLINED" && (
        <div className="alert alert-info mt-6">
          You declined to quote this request. If the buyer is still collecting offers, you can change
          your mind and submit a quote below.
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
                {isRequirementOnly ? (
                  "Free-text requirement · price it as one lot"
                ) : (
                  <>
                    {inquiry.items.length} {inquiry.items.length === 1 ? "line" : "lines"} ·{" "}
                    {formatNumber(inquiry.items.reduce((sum, item) => sum + item.quantity, 0))}{" "}
                    units total
                  </>
                )}
              </span>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{isRequirementOnly ? "Requirement" : "Product"}</th>
                    <th className="text-right">Quantity</th>
                    <th>Buyer notes</th>
                  </tr>
                </thead>
                <tbody>
                  {inquiry.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <p className="font-semibold text-ink">{item.productName}</p>
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {item.brand ? `${item.brand} · ` : ""}
                          {item.category}
                        </p>
                      </td>
                      <td className="whitespace-nowrap text-right font-semibold text-ink">
                        {formatNumber(item.quantity)}{" "}
                        <span className="text-xs font-normal text-ink-soft">{item.unit}</span>
                      </td>
                      <td className="max-w-[280px] text-xs text-ink-soft">{item.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {isOpen ? (
            <section className="card mt-8 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold text-ink">
                    {quote ? "Revise your quote" : "Submit your quote"}
                  </h2>
                  <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">
                    {quote && quoteSubmitted ? (
                      <>
                        You submitted quote{" "}
                        <span className="font-mono font-semibold text-ink">{quote.reference}</span>{" "}
                        on {formatDateTime(quote.updatedAt)}. You can update it any time until the
                        buyer accepts a quote — updates replace the previous offer.
                      </>
                    ) : (
                      <>
                        Price every line and set your lead time and terms. The buyer compares your
                        offer with other dealers&apos; quotes; you can revise it until they choose.
                      </>
                    )}
                  </p>
                </div>
                {quote && quoteSubmitted && (
                  <StatusPill status={quote.status} />
                )}
              </div>

              <div className="mt-5">
                <QuoteForm inquiryId={inquiry.id} items={formItems} initial={initial} />
              </div>

              {canDecline && (
                <div className="mt-6 border-t border-rule pt-4">
                  <p className="mb-2 text-xs leading-relaxed text-ink-soft">
                    Can&apos;t supply this request? Decline so the buyer knows where they stand
                    {quoteSubmitted ? " — your submitted quote will be withdrawn." : "."}
                  </p>
                  <DeclineRfqButton inquiryId={inquiry.id} />
                </div>
              )}
            </section>
          ) : quote ? (
            <section className="card mt-8 overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule bg-mist/60 p-5">
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                    Your quote
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <h2 className="font-mono text-base font-bold text-ink">{quote.reference}</h2>
                    <StatusPill status={quote.status} />
                  </div>
                  <p className="mt-1 text-xs text-ink-soft">
                    {quoteAccepted
                      ? `Accepted by the buyer${inquiry.closedAt ? ` on ${formatDate(inquiry.closedAt)}` : ""}.`
                      : quote.status === "REJECTED"
                        ? "Not selected — the buyer accepted another quote."
                        : `Updated ${formatDateTime(quote.updatedAt)}.`}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                    Total
                  </p>
                  <p className="font-laila text-[28px] font-bold leading-tight text-ink">
                    {formatCurrency(quote.totalAmount, quote.currency)}
                  </p>
                  <p className="text-[11px] text-ink-soft">{quote.currency}</p>
                </div>
              </div>

              <div className="flex flex-col gap-4 p-5">
                <dl className="grid gap-x-6 gap-y-3 rounded-xl border border-rule bg-paper p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Lead time</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {quote.leadTimeDays} {quote.leadTimeDays === 1 ? "day" : "days"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Valid until</dt>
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
                    <dd className="mt-0.5 text-[13px] text-ink">{quote.paymentTerms || "To be agreed"}</dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Delivery terms</dt>
                    <dd className="mt-0.5 text-[13px] text-ink">{quote.deliveryTerms || "To be agreed"}</dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Submitted</dt>
                    <dd className="mt-0.5 text-[13px] text-ink">{formatDateTime(quote.createdAt)}</dd>
                  </div>
                </dl>

                {quote.message && (
                  <blockquote className="rounded-xl border-l-[3px] border-brand bg-[#fff8f0] px-4 py-3 text-sm leading-relaxed text-ink">
                    <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-[0.1em] text-brand-deep">
                      Your message to the buyer
                    </span>
                    <span className="whitespace-pre-line">{quote.message}</span>
                  </blockquote>
                )}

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
                              <span className="font-semibold text-ink">
                                {item?.productName ?? "Product"}
                              </span>
                              {item?.brand && (
                                <p className="mt-0.5 text-xs text-ink-soft">{item.brand}</p>
                              )}
                            </td>
                            <td className="whitespace-nowrap text-right">
                              {formatNumber(line.quantity)}{" "}
                              <span className="text-xs text-ink-soft">{item?.unit ?? "pcs"}</span>
                            </td>
                            <td className="whitespace-nowrap text-right">
                              {formatCurrency(line.unitPrice, quote.currency)}
                            </td>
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
            </section>
          ) : (
            <section className="card mt-8 p-6">
              <h2 className="text-lg font-semibold text-ink">No quote submitted</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                {cancelled
                  ? "The buyer cancelled this inquiry before a quote was agreed."
                  : displayStatus === "DECLINED"
                    ? "You declined to quote this request."
                    : "This inquiry closed before you submitted a quote."}
              </p>
            </section>
          )}

          {(canMessage || messages.length > 0) && (
            <section id="messages" className="card mt-8 scroll-mt-24 overflow-hidden">
              <div className="border-b border-rule px-5 py-4">
                <h2 className="text-lg font-semibold text-ink">Messages with the buyer</h2>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                  Clarify specifications, lead times or terms before quoting. The buyer is notified
                  in-app and by email.
                </p>
              </div>

              <div className="flex flex-col gap-3 px-5 py-5">
                {messages.length === 0 ? (
                  <p className="rounded-xl bg-mist px-4 py-6 text-center text-sm text-ink-soft">
                    No messages yet. Ask the buyer a question below to get clarity before you quote.
                  </p>
                ) : (
                  messages.map((message) => {
                    const fromDealer = message.senderRole === "DEALER";
                    return (
                      <div
                        key={message.id}
                        className={`flex ${fromDealer ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                            fromDealer
                              ? "rounded-br-md bg-ink text-white"
                              : "rounded-bl-md border border-rule bg-paper text-ink"
                          }`}
                        >
                          <p
                            className={`mb-1 text-[11px] font-semibold ${
                              fromDealer ? "text-white/70" : "text-ink-soft"
                            }`}
                          >
                            {fromDealer ? "You" : buyer.name} · {formatDateTime(message.createdAt)}
                          </p>
                          <p className="whitespace-pre-line break-words">{message.body}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {canMessage ? (
                <div className="border-t border-rule bg-mist/40 px-5 py-4">
                  <MessageForm
                    inquiryId={inquiry.id}
                    dealerId={dealerId}
                    surface="dealer"
                    placeholder="Message the buyer…"
                    hint={
                      awarded
                        ? "Deal agreed — coordinate payment, shipping and delivery here."
                        : "The buyer is notified in-app and by email."
                    }
                  />
                </div>
              ) : (
                <div className="border-t border-rule px-5 py-3.5 text-xs text-ink-soft">
                  This inquiry is closed, so messaging is no longer available.
                </div>
              )}
            </section>
          )}
        </main>

        <aside className="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start">
          <div className="card card-pad">
            <h2 className="text-lg font-semibold text-ink">Request summary</h2>
            <dl className="mt-4 flex flex-col gap-3">
              <SummaryRow label="Your status">
                <StatusPill status={displayStatus} />
              </SummaryRow>
              <SummaryRow label="Reference">
                <span className="font-mono">{inquiry.reference}</span>
              </SummaryRow>
              <SummaryRow label="Received">{formatDateTime(recipient.notifiedAt)}</SummaryRow>
              <SummaryRow label="Buyer">
                {buyer.name}
                {buyer.company ? (
                  <span className="block text-xs font-normal text-ink-soft">{buyer.company}</span>
                ) : null}
              </SummaryRow>
              <SummaryRow label="Delivery to">
                {inquiry.destinationCity}, {inquiry.destinationCountry}
              </SummaryRow>
              <SummaryRow label="Required by">
                {inquiry.requiredBy ? formatDate(inquiry.requiredBy) : "Flexible"}
              </SummaryRow>
              {inquiry.budget && <SummaryRow label="Budget">{inquiry.budget}</SummaryRow>}
              {inquiry.closedAt && (
                <SummaryRow label="Closed">{formatDate(inquiry.closedAt)}</SummaryRow>
              )}
            </dl>
            {inquiry.notes && (
              <div className="mt-4 rounded-xl bg-mist p-3.5">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">
                  Notes from the buyer
                </p>
                <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-ink">
                  {inquiry.notes}
                </p>
              </div>
            )}
          </div>

          {awarded ? (
            <div className="card card-pad border-[#8fd3aa] bg-[#f1faf5]">
              <h2 className="text-lg font-semibold text-ink">Buyer contact</h2>
              <p className="mt-0.5 text-xs text-ink-soft">
                Unlocked because the buyer accepted your quote.
              </p>
              <dl className="mt-3 flex flex-col gap-2.5 text-sm">
                <div>
                  <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Name</dt>
                  <dd className="mt-0.5 font-medium text-ink">{buyer.name}</dd>
                </div>
                {buyer.company && (
                  <div>
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Company</dt>
                    <dd className="mt-0.5 font-medium text-ink">{buyer.company}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Email</dt>
                  <dd className="mt-0.5">
                    <a href={`mailto:${buyer.email}`} className="link-ember break-all">
                      {buyer.email}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-ink-soft">Phone</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {buyer.phone ? (
                      <a href={`tel:${buyer.phone}`} className="hover:text-brand-deep">
                        {buyer.phone}
                      </a>
                    ) : (
                      "Not provided"
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="card card-pad">
              <h2 className="text-lg font-semibold text-ink">Buyer contact</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                For privacy, the buyer&apos;s email and phone are shared only with the dealer whose
                quote is accepted. Until then, use messages to ask questions — the buyer sees your
                name and company.
              </p>
              {canMessage && (
                <a href="#messages" className="link-ember mt-2 inline-block text-sm">
                  Message the buyer →
                </a>
              )}
            </div>
          )}

          {review && (
            <div className="card card-pad">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-ink">Buyer review</h2>
                <Stars rating={review.rating} size={13} showValue />
              </div>
              {review.title && (
                <p className="mt-2 text-sm font-semibold text-ink">{review.title}</p>
              )}
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                {review.comment}
              </p>
              <p className="mt-2 text-[11px] text-ink-soft">
                {buyer.name} · {formatRelative(review.createdAt)}
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
