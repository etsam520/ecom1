"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { createInquiryAction } from "@/app/actions/inquiry";
import CategoryArt from "@/components/CategoryArt";
import { useBasket } from "@/components/providers/BasketProvider";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";
import { categoryArt } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";

type BasketUser = { name: string; role: string; company: string } | null;

export default function BasketCheckout({
  user,
  countries,
  defaultCountry,
}: {
  user: BasketUser;
  countries: string[];
  defaultCountry: string;
}) {
  const router = useRouter();
  const { items, ready, count, remove, setQuantity, clear } = useBasket();
  const [state, formAction] = useActionState(createInquiryAction, IDLE_ACTION_STATE);

  useEffect(() => {
    if (state.ok && state.inquiryId) {
      clear();
      router.push(`/inquiries/${state.inquiryId}?created=1`);
    }
  }, [state, clear, router]);

  if (!ready) {
    return (
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="card h-56 animate-pulse bg-mist" />
        <div className="card h-72 animate-pulse bg-mist" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="card mt-8 flex flex-col items-center gap-4 px-6 py-16 text-center">
        <CategoryArt art="handling" className="h-28 w-44 rounded-2xl opacity-95" />
        <h2 className="text-xl font-semibold text-ink">Your inquiry list is empty</h2>
        <p className="max-w-md text-sm leading-relaxed text-ink-soft">
          Browse the catalog and add the products you need with the quantities you want to quote.
          You can add items from several categories in one inquiry.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link href="/products" className="btn btn-primary">
            Browse products
          </Link>
          <Link href="/categories" className="btn btn-outline">
            Shop by category
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-ink">
            {count} {count === 1 ? "product" : "products"} in your inquiry
          </h2>
          <button type="button" onClick={clear} className="text-sm font-semibold text-ink-soft hover:text-red-700">
            Clear list
          </button>
        </div>

        <ul className="mt-4 flex flex-col gap-4">
          {items.map((item) => (
            <li key={item.productId} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
              <Link href={item.slug ? `/products/${item.slug}` : "/products"} className="shrink-0">
                <CategoryArt art={categoryArt(item.categorySlug)} className="h-24 w-full rounded-xl sm:w-36" />
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge badge-slate normal-case tracking-normal">{item.category || "Industrial supply"}</span>
                  {item.brand && (
                    <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-soft">{item.brand}</span>
                  )}
                </div>
                <Link
                  href={item.slug ? `/products/${item.slug}` : "/products"}
                  className="mt-1.5 block text-[15px] font-semibold leading-snug text-ink hover:text-brand-deep"
                >
                  {item.name}
                </Link>
                <p className="mt-1 text-xs text-ink-soft">
                  Min. order {formatNumber(item.moq)} {item.unit} · typical lead time {item.leadTimeDays} days
                </p>
              </div>
              <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                <div className="flex items-center gap-1.5">
                  <label htmlFor={`basket-qty-${item.productId}`} className="sr-only">
                    Quantity for {item.name}
                  </label>
                  <input
                    id={`basket-qty-${item.productId}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={1_000_000}
                    value={item.quantity}
                    onChange={(event) => setQuantity(item.productId, Number(event.target.value))}
                    className="input w-24 py-1.5 text-center font-semibold"
                  />
                  <span className="text-xs font-semibold text-ink-soft">{item.unit}</span>
                </div>
                <button
                  type="button"
                  onClick={() => remove(item.productId)}
                  className="text-xs font-semibold text-ink-soft underline-offset-2 hover:text-red-700 hover:underline"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Link href="/products" className="btn btn-outline btn-sm">
            + Add more products
          </Link>
          <Link href="/categories" className="btn btn-ghost btn-sm">
            Browse categories
          </Link>
        </div>
      </section>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="card card-pad">
          <h2 className="text-lg font-semibold text-ink">Inquiry details</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            We use these details to match your inquiry with dealers and to show them where the
            order needs to be delivered.
          </p>

          {state.error && (
            <div className="alert alert-error mt-4" role="alert">
              {state.error}
              {state.authRequired && (
                <>
                  {" "}
                  <Link href="/login?next=%2Fbasket" className="font-semibold underline">
                    Sign in
                  </Link>{" "}
                  or{" "}
                  <Link href="/register?next=%2Fbasket" className="font-semibold underline">
                    create a buyer account
                  </Link>
                  .
                </>
              )}
            </div>
          )}

          {user ? (
            <form action={formAction} className="mt-4 flex flex-col gap-4">
              <input
                type="hidden"
                name="items"
                value={JSON.stringify(items.map((item) => ({ productId: item.productId, quantity: item.quantity })))}
              />
              <div className="rounded-xl bg-mist px-3.5 py-2.5 text-[13px] text-ink-soft">
                Sending as <strong className="text-ink">{user.name}</strong>
                {user.company ? ` · ${user.company}` : ""}
                {user.role !== "BUYER" ? ` (${user.role.toLowerCase()} account)` : ""}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="destinationCountry">
                    Delivery country *
                  </label>
                  <select
                    id="destinationCountry"
                    name="destinationCountry"
                    required
                    defaultValue={defaultCountry}
                    className="select"
                  >
                    <option value="">Select country…</option>
                    {countries.map((country) => (
                      <option key={country} value={country}>
                        {country}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="destinationCity">
                    Delivery city *
                  </label>
                  <input
                    id="destinationCity"
                    name="destinationCity"
                    required
                    placeholder="e.g. Pune"
                    className="input"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="requiredBy">
                    Required by <span className="font-normal normal-case tracking-normal">(optional)</span>
                  </label>
                  <input id="requiredBy" name="requiredBy" type="date" className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="budget">
                    Budget <span className="font-normal normal-case tracking-normal">(optional)</span>
                  </label>
                  <input
                    id="budget"
                    name="budget"
                    placeholder="e.g. USD 25,000 total"
                    className="input"
                  />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="notes">
                  Notes for dealers <span className="font-normal normal-case tracking-normal">(optional)</span>
                </label>
                <textarea
                  id="notes"
                  name="notes"
                  rows={4}
                  placeholder="Specifications, standards, certifications, delivery terms, payment expectations…"
                  className="textarea"
                />
              </div>
              <SubmitButton className="btn btn-primary btn-lg w-full" pendingText="Sending your inquiry…">
                Send inquiry to matching dealers
              </SubmitButton>
              <p className="text-center text-xs leading-relaxed text-ink-soft">
                Free for buyers. Up to 20 matching dealers are notified; Prime Dealers first. No
                payment is taken on FirmExpo Ecom.
              </p>
            </form>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              <div className="alert alert-info">
                Sign in to send this inquiry. Your list is saved on this device, so it will still be
                here after you sign in.
              </div>
              <Link href="/login?next=%2Fbasket" className="btn btn-primary w-full">
                Sign in to send inquiry
              </Link>
              <Link href="/register?next=%2Fbasket" className="btn btn-outline w-full">
                Create a buyer account
              </Link>
              <p className="text-center text-xs text-ink-soft">
                Dealer?{" "}
                <Link href="/register?tab=dealer" className="link-ember">
                  Claim your dealership
                </Link>
              </p>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
