"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { updateDealerProfileAction } from "@/app/actions/dealer";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";
import { DEALER_VISIBILITY_FIELDS } from "@/lib/catalog";

export type DealerProfileInitial = {
  companyName: string;
  contactName: string;
  contactRole: string;
  phone: string;
  website: string;
  address: string;
  description: string;
  brands: string;
  highlights: string;
  logoUrl: string;
  coverImageUrl: string;
  supplyRange: "WORLDWIDE" | "SELECTED_REGION";
  categories: string[];
  supplyRegions: string[];
  visibility: Record<string, boolean>;
};

const VISIBILITY_COPY: Record<string, { label: string; hint: string }> = {
  companyName: { label: "Company name", hint: "Your public company name." },
  supplyRange: { label: "Supply range & regions", hint: "Where you supply to." },
  logoUrl: { label: "Logo", hint: "Your uploaded logo or generated initials." },
  coverImageUrl: { label: "Cover image", hint: "Banner shown at the top of your profile." },
  description: { label: "About", hint: "Your description of what you supply." },
  brands: { label: "Brands", hint: "Brand lines buyers can search by." },
  categories: { label: "Product categories", hint: "Categories you are matched to." },
  highlights: { label: "Highlights", hint: "Bullet points on your profile." },
  contactName: { label: "Contact name", hint: "The person buyers can address." },
  contactRole: { label: "Contact role", hint: "Job title next to the contact name." },
  email: { label: "Business email", hint: "Direct email link on your profile." },
  phone: { label: "Phone", hint: "Phone and WhatsApp link on your profile." },
  website: { label: "Website", hint: "Link to your company website." },
  address: { label: "Address", hint: "Shown as your location on your profile." },
};

export default function DealerProfileForm({
  initial,
  email,
  categoryOptions,
  regionOptions,
}: {
  initial: DealerProfileInitial;
  email: string;
  categoryOptions: { value: string; label: string }[];
  regionOptions: { value: string; label: string }[];
}) {
  const router = useRouter();
  const [state, formAction] = useActionState(updateDealerProfileAction, IDLE_ACTION_STATE);
  const [supplyRange, setSupplyRange] = useState<"WORLDWIDE" | "SELECTED_REGION">(
    initial.supplyRange,
  );

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  const knownCategories = new Set(categoryOptions.map((option) => option.value));
  const extraCategories = initial.categories.filter((category) => !knownCategories.has(category));

  return (
    <form action={formAction} className="flex flex-col gap-6">
      {state.ok && <div className="alert alert-success">{state.message}</div>}
      {state.error && (
        <div className="alert alert-error" role="alert">
          {state.error}
        </div>
      )}

      <section className="card card-pad">
        <h2 className="text-lg font-semibold text-ink">Business & contact details</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
          Buyers see these details on your public profile, subject to the visibility settings
          below.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="profile-companyName">
              Company name *
            </label>
            <input
              id="profile-companyName"
              name="companyName"
              required
              maxLength={220}
              defaultValue={initial.companyName}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="profile-contactName">
              Contact name
            </label>
            <input
              id="profile-contactName"
              name="contactName"
              maxLength={160}
              defaultValue={initial.contactName}
              placeholder="e.g. Priya Sharma"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="profile-contactRole">
              Contact role
            </label>
            <input
              id="profile-contactRole"
              name="contactRole"
              maxLength={120}
              defaultValue={initial.contactRole}
              placeholder="e.g. Sales Manager"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="profile-phone">
              Phone / WhatsApp
            </label>
            <input
              id="profile-phone"
              name="phone"
              maxLength={80}
              defaultValue={initial.phone}
              placeholder="+1 555 010 2030"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="profile-email">
              Business email
            </label>
            <input
              id="profile-email"
              type="email"
              value={email}
              readOnly
              disabled
              className="input cursor-not-allowed bg-mist text-ink-soft"
            />
            <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
              Used for sign-in, quote notifications and buyer matching. To change it, contact{" "}
              <a href="mailto:community@firmexpo.com" className="link-ember">
                community@firmexpo.com
              </a>
              .
            </p>
          </div>
          <div>
            <label className="label" htmlFor="profile-website">
              Website
            </label>
            <input
              id="profile-website"
              name="website"
              type="url"
              maxLength={2048}
              defaultValue={initial.website}
              placeholder="https://www.example.com"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="profile-address">
              Address / location
            </label>
            <input
              id="profile-address"
              name="address"
              maxLength={500}
              defaultValue={initial.address}
              placeholder="City, State, Country"
              className="input"
            />
          </div>
        </div>
      </section>

      <section className="card card-pad">
        <h2 className="text-lg font-semibold text-ink">About your dealership</h2>
        <div className="mt-4 flex flex-col gap-4">
          <div>
            <label className="label" htmlFor="profile-description">
              Description *
            </label>
            <textarea
              id="profile-description"
              name="description"
              rows={7}
              required
              minLength={40}
              maxLength={20000}
              defaultValue={initial.description}
              placeholder="What you supply, your specialities, brands, stock position, export experience and service promise…"
              className="textarea"
            />
            <p className="mt-1 text-[11px] text-ink-soft">
              At least 40 characters. This is the main text on your public profile.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="profile-brands">
                Brands you supply
              </label>
              <textarea
                id="profile-brands"
                name="brands"
                rows={5}
                defaultValue={initial.brands}
                placeholder={"Siemens\nFanuc\nABB"}
                className="textarea"
              />
              <p className="mt-1 text-[11px] text-ink-soft">
                One per line or comma-separated. Buyers can filter dealers by brand.
              </p>
            </div>
            <div>
              <label className="label" htmlFor="profile-highlights">
                Highlights
              </label>
              <textarea
                id="profile-highlights"
                name="highlights"
                rows={5}
                defaultValue={initial.highlights}
                placeholder={"24-hour quote turnaround\nGlobal shipping\nObsolete parts sourcing"}
                className="textarea"
              />
              <p className="mt-1 text-[11px] text-ink-soft">
                One short line each, shown as bullets on your profile.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="card card-pad">
        <h2 className="text-lg font-semibold text-ink">Product categories</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
          Choose every category you can quote. We match buyer inquiries to dealers by category and
          brand — Prime Dealers are notified first.
        </p>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {categoryOptions.map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-rule bg-paper px-3.5 py-2.5 text-sm text-ink transition-colors hover:border-ink/30 has-[:checked]:border-ink has-[:checked]:bg-mist"
            >
              <input
                type="checkbox"
                name="categories"
                value={option.value}
                defaultChecked={initial.categories.includes(option.value)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#ec740a]"
              />
              <span className="leading-snug">{option.label}</span>
            </label>
          ))}
          {extraCategories.map((category) => (
            <label
              key={`extra-${category}`}
              className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-rule bg-paper px-3.5 py-2.5 text-sm text-ink transition-colors hover:border-ink/30 has-[:checked]:border-ink has-[:checked]:bg-mist"
            >
              <input
                type="checkbox"
                name="categories"
                value={category}
                defaultChecked
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#ec740a]"
              />
              <span className="leading-snug">{category}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="card card-pad">
        <h2 className="text-lg font-semibold text-ink">Supply range</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
          Tell buyers where you can deliver. Worldwide suppliers appear in more searches.
        </p>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-rule bg-paper px-3.5 py-3 text-sm text-ink transition-colors hover:border-ink/30 has-[:checked]:border-ink has-[:checked]:bg-mist">
            <input
              type="radio"
              name="supplyRange"
              value="WORLDWIDE"
              checked={supplyRange === "WORLDWIDE"}
              onChange={() => setSupplyRange("WORLDWIDE")}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#ec740a]"
            />
            <span>
              <span className="block font-semibold">Worldwide</span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                You ship to buyers in any country.
              </span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-rule bg-paper px-3.5 py-3 text-sm text-ink transition-colors hover:border-ink/30 has-[:checked]:border-ink has-[:checked]:bg-mist">
            <input
              type="radio"
              name="supplyRange"
              value="SELECTED_REGION"
              checked={supplyRange === "SELECTED_REGION"}
              onChange={() => setSupplyRange("SELECTED_REGION")}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#ec740a]"
            />
            <span>
              <span className="block font-semibold">Selected regions</span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                You supply only to the regions you choose.
              </span>
            </span>
          </label>
        </div>
        {supplyRange === "SELECTED_REGION" && (
          <div className="mt-4 rounded-xl border border-rule bg-paper p-4">
            <p className="label">Regions you supply to</p>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {regionOptions.map((region) => (
                <label key={region.value} className="flex cursor-pointer items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    name="regions"
                    value={region.value}
                    defaultChecked={initial.supplyRegions.includes(region.value)}
                    className="h-4 w-4 shrink-0 accent-[#ec740a]"
                  />
                  {region.label}
                </label>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="card card-pad">
        <h2 className="text-lg font-semibold text-ink">Logo & cover image</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
          Paste public image URLs (https://…) or leave blank — we generate branded artwork from your
          initials automatically.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="profile-logoUrl">
              Logo URL
            </label>
            <input
              id="profile-logoUrl"
              name="logoUrl"
              type="url"
              maxLength={2048}
              defaultValue={initial.logoUrl}
              placeholder="https://…/logo.png"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="profile-coverImageUrl">
              Cover image URL
            </label>
            <input
              id="profile-coverImageUrl"
              name="coverImageUrl"
              type="url"
              maxLength={2048}
              defaultValue={initial.coverImageUrl}
              placeholder="https://…/banner.jpg"
              className="input"
            />
          </div>
        </div>
      </section>

      <section className="card card-pad">
        <h2 className="text-lg font-semibold text-ink">Profile visibility</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
          Tick what buyers can see on your public profile. Untick anything you prefer to keep
          private — buyers can still contact you through FirmExpo Ecom messages.
        </p>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {DEALER_VISIBILITY_FIELDS.map((field) => {
            const copy = VISIBILITY_COPY[field] ?? { label: field, hint: "" };
            return (
              <label
                key={field}
                className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-rule bg-paper px-3.5 py-2.5 text-sm text-ink transition-colors hover:border-ink/30"
              >
                <input
                  type="checkbox"
                  name={`vis_${field}`}
                  defaultChecked={initial.visibility[field] !== false}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#ec740a]"
                />
                <span>
                  <span className="block font-medium leading-snug">{copy.label}</span>
                  {copy.hint && <span className="mt-0.5 block text-xs text-ink-soft">{copy.hint}</span>}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-soft">
          Changes go live on your public profile as soon as you save.
        </p>
        <SubmitButton className="btn btn-primary btn-lg" pendingText="Saving profile…">
          Save profile
        </SubmitButton>
      </div>
    </form>
  );
}
