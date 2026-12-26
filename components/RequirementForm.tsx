"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { createRequirementInquiryAction } from "@/app/actions/inquiry";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";

const DRAFT_KEY = "firmexpo_ecom_requirement_draft";
const MAX_DESCRIPTION = 2500;

type RequirementUser = { name: string; role: string; company: string } | null;

type Draft = {
  context: string;
  description: string;
  destinationCountry: string;
  destinationCity: string;
  requiredBy: string;
  budget: string;
};

export default function RequirementForm({
  user,
  countries,
  defaultCountry,
  nextPath,
  query = "",
  categorySlug = "",
  contextKey,
}: {
  user: RequirementUser;
  countries: string[];
  defaultCountry: string;
  nextPath: string;
  query?: string;
  categorySlug?: string;
  contextKey: string;
}) {
  const router = useRouter();
  const [state, formAction] = useActionState(createRequirementInquiryAction, IDLE_ACTION_STATE);
  const [description, setDescription] = useState("");
  const [country, setCountry] = useState(defaultCountry);
  const [city, setCity] = useState("");
  const [requiredBy, setRequiredBy] = useState("");
  const [budget, setBudget] = useState("");
  const hydrated = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as Partial<Draft>;
        if (draft && draft.context === contextKey) {
          if (typeof draft.description === "string") {
            setDescription(draft.description.slice(0, MAX_DESCRIPTION));
          }
          if (typeof draft.destinationCountry === "string") {
            setCountry(draft.destinationCountry);
          }
          if (typeof draft.destinationCity === "string") setCity(draft.destinationCity);
          if (typeof draft.requiredBy === "string") setRequiredBy(draft.requiredBy);
          if (typeof draft.budget === "string") setBudget(draft.budget);
        }
      }
    } catch {
      // Ignore unreadable draft storage (private mode or corrupt data).
    }
    hydrated.current = true;
  }, [contextKey]);

  useEffect(() => {
    if (!hydrated.current) return;
    try {
      const hasContent = Boolean(
        description.trim() ||
          city.trim() ||
          requiredBy ||
          budget.trim() ||
          (country && country !== defaultCountry),
      );
      if (hasContent) {
        const draft: Draft = {
          context: contextKey,
          description,
          destinationCountry: country,
          destinationCity: city,
          requiredBy,
          budget,
        };
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      } else {
        window.localStorage.removeItem(DRAFT_KEY);
      }
    } catch {
      // Storage unavailable — the form still works without a draft.
    }
  }, [contextKey, description, country, city, requiredBy, budget, defaultCountry]);

  useEffect(() => {
    if (state.ok && state.inquiryId) {
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        // Ignore storage errors on success.
      }
      router.push(`/inquiries/${state.inquiryId}?created=1`);
    }
  }, [state, router]);

  const loginHref = `/login?next=${encodeURIComponent(nextPath)}`;
  const registerHref = `/register?next=${encodeURIComponent(nextPath)}`;

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4 text-left">
      <input type="hidden" name="query" value={query} />
      <input type="hidden" name="category" value={categorySlug} />

      {state.error && (
        <div className="alert alert-error" role="alert">
          {state.error}
          {state.authRequired && (
            <>
              {" "}
              <Link href={loginHref} className="font-semibold underline">
                Sign in
              </Link>{" "}
              or{" "}
              <Link href={registerHref} className="font-semibold underline">
                create a buyer account
              </Link>{" "}
              to send it, then come back to this page.
            </>
          )}
        </div>
      )}

      {user ? (
        <div className="rounded-xl bg-mist px-3.5 py-2.5 text-[13px] text-ink-soft">
          Sending as <strong className="text-ink">{user.name}</strong>
          {user.company ? ` · ${user.company}` : ""}
          {user.role !== "BUYER" ? ` (${user.role.toLowerCase()} account)` : ""}
        </div>
      ) : (
        <div className="alert alert-info">
          You will need a free buyer account to send this. Your description is kept on this device,
          so it is still here after you{" "}
          <Link href={loginHref} className="font-semibold underline">
            sign in
          </Link>{" "}
          or{" "}
          <Link href={registerHref} className="font-semibold underline">
            register
          </Link>
          .
        </div>
      )}

      <div>
        <label className="label" htmlFor="requirement-description">
          Describe what you need *
        </label>
        <textarea
          id="requirement-description"
          name="description"
          required
          minLength={10}
          maxLength={MAX_DESCRIPTION}
          rows={5}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="e.g. 2 × FANUC AC servo motor A06B-6114-H209, or an equivalent, for a CNC machining centre. Include quantity, specifications, brand preferences and any standards or certifications."
          className="textarea"
          aria-describedby="requirement-description-hint"
        />
        <div className="mt-1 flex items-start justify-between gap-3 text-xs leading-relaxed text-ink-soft">
          <p id="requirement-description-hint">
            Include quantity, specifications, brand preferences and any standards or certifications.
          </p>
          <span className="shrink-0 tabular-nums">
            {description.length}/{MAX_DESCRIPTION}
          </span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="requirement-country">
            Delivery country *
          </label>
          <select
            id="requirement-country"
            name="destinationCountry"
            required
            value={country}
            onChange={(event) => setCountry(event.target.value)}
            className="select"
          >
            <option value="">Select country…</option>
            {countries.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="requirement-city">
            Delivery city *
          </label>
          <input
            id="requirement-city"
            name="destinationCity"
            required
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="e.g. Pune"
            className="input"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="requirement-required-by">
            Required by{" "}
            <span className="font-normal normal-case tracking-normal">(optional)</span>
          </label>
          <input
            id="requirement-required-by"
            name="requiredBy"
            type="date"
            value={requiredBy}
            onChange={(event) => setRequiredBy(event.target.value)}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="requirement-budget">
            Budget <span className="font-normal normal-case tracking-normal">(optional)</span>
          </label>
          <input
            id="requirement-budget"
            name="budget"
            maxLength={160}
            value={budget}
            onChange={(event) => setBudget(event.target.value)}
            placeholder="e.g. USD 25,000 total"
            className="input"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <SubmitButton className="btn btn-primary btn-lg w-full" pendingText="Sending your requirement…">
          Send requirement to matching dealers
        </SubmitButton>
        <p className="text-center text-xs leading-relaxed text-ink-soft">
          {query ? (
            <>
              We will also tell dealers what you searched for (“{query}”) to improve matching.{" "}
            </>
          ) : null}
          Free for buyers. Matching dealers — up to 20, Prime Dealers first — review your
          requirement and send quotes. No payment is taken on FirmExpo Ecom.
        </p>
      </div>
    </form>
  );
}
