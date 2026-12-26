"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { claimDealerAction, registerBuyerAction } from "@/app/actions/auth";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";

type Tab = "buyer" | "dealer";

export default function RegisterForm({
  initialTab,
  next,
  countries,
}: {
  initialTab: Tab;
  next: string;
  countries: string[];
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [buyerState, buyerAction] = useActionState(registerBuyerAction, IDLE_ACTION_STATE);
  const [dealerState, dealerAction] = useActionState(claimDealerAction, IDLE_ACTION_STATE);

  const tabClass = (value: Tab) =>
    `flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
      tab === value ? "bg-ink text-white shadow-sm" : "text-ink-soft hover:bg-mist hover:text-ink"
    }`;

  return (
    <div className="card card-pad">
      <h1 className="display text-[clamp(26px,3vw,36px)]">
        {tab === "buyer" ? "Create your buyer account" : "Claim your dealership"}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        {tab === "buyer"
          ? "Free for buyers. Send inquiries to matching dealers and compare their quotes in one place."
          : "Already listed in the FirmExpo dealer directory? Register with the business email on your listing to activate your dealer portal."}
      </p>

      <div className="mt-5 flex gap-1.5 rounded-2xl border border-rule bg-paper p-1.5" role="tablist" aria-label="Account type">
        <button type="button" role="tab" aria-selected={tab === "buyer"} className={tabClass("buyer")} onClick={() => setTab("buyer")}>
          I&apos;m a buyer
        </button>
        <button type="button" role="tab" aria-selected={tab === "dealer"} className={tabClass("dealer")} onClick={() => setTab("dealer")}>
          I&apos;m a dealer
        </button>
      </div>

      {tab === "buyer" ? (
        <form action={buyerAction} className="mt-6 flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
          {buyerState.error && (
            <div className="alert alert-error" role="alert">{buyerState.error}</div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="buyer-name">Full name *</label>
              <input id="buyer-name" name="name" required autoComplete="name" placeholder="e.g. Priya Sharma" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="buyer-company">Company</label>
              <input id="buyer-company" name="company" autoComplete="organization" placeholder="e.g. Shakti Engineering Works" className="input" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="buyer-email">Work email *</label>
              <input id="buyer-email" name="email" type="email" required autoComplete="email" placeholder="you@company.com" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="buyer-phone">Phone</label>
              <input id="buyer-phone" name="phone" type="tel" autoComplete="tel" placeholder="+91 98…" className="input" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="buyer-country">Country</label>
            <select id="buyer-country" name="country" defaultValue="" className="select">
              <option value="">Select country…</option>
              {countries.map((country) => (
                <option key={country} value={country}>{country}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="buyer-password">Password *</label>
              <input id="buyer-password" name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters, letters & numbers" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="buyer-confirm">Confirm password *</label>
              <input id="buyer-confirm" name="confirmPassword" type="password" required minLength={8} autoComplete="new-password" placeholder="Repeat password" className="input" />
            </div>
          </div>
          <p className="text-xs text-ink-soft">
            Password must be at least 8 characters and include a letter and a number.
          </p>
          <SubmitButton className="btn btn-primary btn-lg w-full" pendingText="Creating your account…">
            Create buyer account
          </SubmitButton>
        </form>
      ) : (
        <form action={dealerAction} className="mt-6 flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
          <div className="alert alert-info">
            <strong>How claiming works:</strong> enter the <strong>business email listed on your
            FirmExpo dealership profile</strong>. If your dealership is active in the directory and
            not yet claimed, your account is linked to it instantly. Need help?{" "}
            <a href="mailto:community@firmexpo.com" className="font-semibold underline">community@firmexpo.com</a>
          </div>
          {dealerState.error && (
            <div className="alert alert-error" role="alert">{dealerState.error}</div>
          )}
          <div>
            <label className="label" htmlFor="dealer-email">Business email on your dealer profile *</label>
            <input id="dealer-email" name="email" type="email" required autoComplete="email" placeholder="sales@yourdealership.com" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="dealer-name">Contact name</label>
            <input id="dealer-name" name="name" autoComplete="name" placeholder="Optional — defaults to the name on your listing" className="input" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="dealer-password">Password *</label>
              <input id="dealer-password" name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters, letters & numbers" className="input" />
            </div>
            <div>
              <label className="label" htmlFor="dealer-confirm">Confirm password *</label>
              <input id="dealer-confirm" name="confirmPassword" type="password" required minLength={8} autoComplete="new-password" placeholder="Repeat password" className="input" />
            </div>
          </div>
          <p className="text-xs text-ink-soft">
            Not listed yet?{" "}
            <a href="https://firmexpo.com" target="_blank" rel="noopener noreferrer" className="link-ember">
              List your dealership on FirmExpo
            </a>{" "}
            first, then claim it here after the next directory sync.
          </p>
          <SubmitButton className="btn btn-primary btn-lg w-full" pendingText="Activating your dealership…">
            Claim dealership &amp; open dealer portal
          </SubmitButton>
        </form>
      )}

      <p className="mt-5 border-t border-rule pt-4 text-sm text-ink-soft">
        Already have an account?{" "}
        <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="link-ember">
          Sign in
        </Link>
      </p>
    </div>
  );
}
