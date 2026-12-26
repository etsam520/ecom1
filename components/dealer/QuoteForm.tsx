"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { submitQuoteAction } from "@/app/actions/dealer";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";
import {
  CURRENCIES,
  DELIVERY_TERMS,
  PAYMENT_TERMS_SUGGESTIONS,
  QUOTE_AVAILABILITY_OPTIONS,
  QUOTE_CONDITIONS,
} from "@/lib/catalog";
import { formatNumber } from "@/lib/format";

export type QuoteFormItem = {
  id: string;
  productName: string;
  brand: string;
  category: string;
  quantity: number;
  unit: string;
  notes: string;
};

export type QuoteFormInitial = {
  currency: string;
  leadTimeDays: number;
  validUntil: string;
  paymentTerms: string;
  deliveryTerms: string;
  warrantyMonths: number | null;
  message: string;
  items: {
    inquiryItemId: string;
    unitPrice: number;
    availability: string;
    condition: string;
    remark: string;
  }[];
};

type LineState = {
  unitPrice: string;
  availability: string;
  condition: string;
  remark: string;
};

function money(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export default function QuoteForm({
  inquiryId,
  items,
  initial,
}: {
  inquiryId: string;
  items: QuoteFormItem[];
  initial?: QuoteFormInitial | null;
}) {
  const router = useRouter();
  const [state, formAction] = useActionState(submitQuoteAction, IDLE_ACTION_STATE);
  const isRevision = Boolean(initial);
  const [currency, setCurrency] = useState(initial?.currency ?? "USD");
  const [lines, setLines] = useState<Record<string, LineState>>(() => {
    const initialById = new Map(
      (initial?.items ?? []).map((line) => [line.inquiryItemId, line]),
    );
    const out: Record<string, LineState> = {};
    for (const item of items) {
      const existing = initialById.get(item.id);
      out[item.id] = {
        unitPrice: existing ? String(existing.unitPrice) : "",
        availability: existing?.availability ?? "In stock",
        condition: existing?.condition ?? "NEW",
        remark: existing?.remark ?? "",
      };
    }
    return out;
  });

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  const updateLine = (id: string, patch: Partial<LineState>) => {
    setLines((previous) => ({
      ...previous,
      [id]: {
        unitPrice: previous[id]?.unitPrice ?? "",
        availability: previous[id]?.availability ?? "In stock",
        condition: previous[id]?.condition ?? "NEW",
        remark: previous[id]?.remark ?? "",
        ...patch,
      },
    }));
  };

  const parsed = items.map((item) => {
    const line: LineState = lines[item.id] ?? {
      unitPrice: "",
      availability: "In stock",
      condition: "NEW",
      remark: "",
    };
    const rawPrice = Number(line.unitPrice);
    const valid = line.unitPrice.trim() !== "" && Number.isFinite(rawPrice) && rawPrice > 0;
    const price = valid ? round2(rawPrice) : 0;
    const total = valid ? round2(price * item.quantity) : 0;
    return { item, line, price, total, valid };
  });
  const pricedCount = parsed.filter((entry) => entry.valid).length;
  const grandTotal = round2(parsed.reduce((sum, entry) => sum + entry.total, 0));
  const allPriced = items.length > 0 && pricedCount === items.length;

  const itemsJson = JSON.stringify(
    parsed.map(({ item, line, price }) => ({
      inquiryItemId: item.id,
      unitPrice: price,
      availability: (line.availability || "On request").trim(),
      condition: line.condition,
      remark: (line.remark || "").trim(),
    })),
  );

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="inquiryId" value={inquiryId} />
      <input type="hidden" name="itemsJson" value={itemsJson} />

      {state.ok && <div className="alert alert-success">{state.message}</div>}
      {state.error && (
        <div className="alert alert-error" role="alert">
          {state.error}
        </div>
      )}

      <datalist id="quote-availability-options">
        {QUOTE_AVAILABILITY_OPTIONS.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>
      <datalist id="quote-payment-options">
        {PAYMENT_TERMS_SUGGESTIONS.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>

      <div>
        <h3 className="text-lg font-semibold text-ink">Itemised pricing</h3>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
          Enter a unit price in {currency} for every requested product. Line totals and the quote
          total update as you type — prices are per unit, excluding or including tax as you state in
          your message.
        </p>
        <div className="mt-3 flex flex-col gap-3">
          {parsed.map(({ item, line, total, valid }) => (
            <div key={item.id} className="rounded-xl border border-rule bg-paper p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug text-ink">{item.productName}</p>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    {item.brand ? `${item.brand} · ` : ""}
                    {item.category}
                  </p>
                  {item.notes && (
                    <p className="mt-1 text-xs text-ink-soft">
                      <span className="font-semibold text-ink">Buyer note:</span> {item.notes}
                    </p>
                  )}
                </div>
                <p className="whitespace-nowrap rounded-lg bg-mist px-2.5 py-1 text-xs font-semibold text-ink">
                  Qty {formatNumber(item.quantity)} {item.unit}
                </p>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[150px_160px_170px_minmax(0,1fr)]">
                <div>
                  <label className="label" htmlFor={`unitPrice-${item.id}`}>
                    Unit price ({currency}) *
                  </label>
                  <input
                    id={`unitPrice-${item.id}`}
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    required
                    value={line.unitPrice}
                    onChange={(event) => updateLine(item.id, { unitPrice: event.target.value })}
                    placeholder="0.00"
                    className="input"
                  />
                </div>
                <div>
                  <label className="label" htmlFor={`condition-${item.id}`}>
                    Condition
                  </label>
                  <select
                    id={`condition-${item.id}`}
                    value={line.condition}
                    onChange={(event) => updateLine(item.id, { condition: event.target.value })}
                    className="select"
                  >
                    {QUOTE_CONDITIONS.map((condition) => (
                      <option key={condition.value} value={condition.value}>
                        {condition.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor={`availability-${item.id}`}>
                    Availability
                  </label>
                  <input
                    id={`availability-${item.id}`}
                    list="quote-availability-options"
                    value={line.availability}
                    onChange={(event) => updateLine(item.id, { availability: event.target.value })}
                    maxLength={80}
                    placeholder="In stock"
                    className="input"
                  />
                </div>
                <div>
                  <label className="label" htmlFor={`remark-${item.id}`}>
                    Remark{" "}
                    <span className="font-normal normal-case tracking-normal">(optional)</span>
                  </label>
                  <input
                    id={`remark-${item.id}`}
                    value={line.remark}
                    onChange={(event) => updateLine(item.id, { remark: event.target.value })}
                    maxLength={500}
                    placeholder="Brand, part number, warranty…"
                    className="input"
                  />
                </div>
              </div>

              <p className="mt-2.5 text-right text-xs text-ink-soft">
                Line total:{" "}
                <strong className="text-sm font-semibold text-ink">
                  {valid ? money(total, currency) : "—"}
                </strong>
              </p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-ink">Quote terms</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label" htmlFor="quote-currency">
              Currency *
            </label>
            <select
              id="quote-currency"
              name="currency"
              required
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
              className="select"
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="quote-lead-time">
              Lead time (days) *
            </label>
            <input
              id="quote-lead-time"
              name="leadTimeDays"
              type="number"
              inputMode="numeric"
              min={0}
              max={3650}
              step={1}
              required
              defaultValue={initial?.leadTimeDays ?? 14}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="quote-valid-until">
              Quote valid until{" "}
              <span className="font-normal normal-case tracking-normal">(optional)</span>
            </label>
            <input
              id="quote-valid-until"
              name="validUntil"
              type="date"
              defaultValue={initial?.validUntil ?? ""}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="quote-warranty">
              Warranty (months){" "}
              <span className="font-normal normal-case tracking-normal">(optional)</span>
            </label>
            <input
              id="quote-warranty"
              name="warrantyMonths"
              type="number"
              inputMode="numeric"
              min={0}
              max={240}
              step={1}
              defaultValue={initial?.warrantyMonths ?? ""}
              placeholder="e.g. 12"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="quote-delivery-terms">
              Delivery terms{" "}
              <span className="font-normal normal-case tracking-normal">(optional)</span>
            </label>
            <select
              id="quote-delivery-terms"
              name="deliveryTerms"
              defaultValue={initial?.deliveryTerms ?? ""}
              className="select"
            >
              <option value="">Not specified</option>
              {DELIVERY_TERMS.map((term) => (
                <option key={term} value={term}>
                  {term}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="quote-payment-terms">
              Payment terms{" "}
              <span className="font-normal normal-case tracking-normal">(optional)</span>
            </label>
            <input
              id="quote-payment-terms"
              name="paymentTerms"
              list="quote-payment-options"
              maxLength={200}
              defaultValue={initial?.paymentTerms ?? ""}
              placeholder="e.g. 30% advance, 70% before dispatch"
              className="input"
            />
          </div>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="quote-message">
          Message to buyer{" "}
          <span className="font-normal normal-case tracking-normal">(optional)</span>
        </label>
        <textarea
          id="quote-message"
          name="message"
          rows={4}
          maxLength={3000}
          defaultValue={initial?.message ?? ""}
          placeholder="What is included, brand or part numbers, shipping notes, assumptions or exclusions…"
          className="textarea"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-rule bg-paper p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-ink-soft">
            Your quote total
          </p>
          <p className="font-laila text-[28px] font-bold leading-tight text-ink">
            {money(grandTotal, currency)}
          </p>
          <p className="text-xs text-ink-soft">
            {pricedCount} of {items.length} {items.length === 1 ? "item" : "items"} priced ·{" "}
            {currency}
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-1.5 sm:items-end">
          <SubmitButton
            className="btn btn-primary btn-lg"
            pendingText={isRevision ? "Updating quote…" : "Submitting quote…"}
            disabled={!allPriced}
          >
            {isRevision ? "Update quote" : "Submit quote to buyer"}
          </SubmitButton>
          {!allPriced && (
            <span className="text-[11px] text-ink-soft sm:text-right">
              Enter a unit price for every item to enable submission.
            </span>
          )}
        </div>
      </div>
    </form>
  );
}
