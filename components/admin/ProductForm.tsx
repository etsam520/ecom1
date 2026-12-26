"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveProductAction } from "@/app/actions/admin";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";
import { CATALOG_CATEGORIES } from "@/lib/catalog";

export type ProductFormInitial = {
  id: string;
  name: string;
  slug: string;
  categorySlug: string;
  brand: string;
  shortDescription: string;
  description: string;
  specsText: string;
  tagsText: string;
  imageUrl: string;
  moq: number;
  unit: string;
  leadTimeDays: number;
  featured: boolean;
  status: string;
};

export default function ProductForm({ initial }: { initial?: ProductFormInitial | null }) {
  const [state, formAction] = useActionState(saveProductAction, IDLE_ACTION_STATE);
  const isEdit = Boolean(initial);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      {state.error && (
        <div className="alert alert-error" role="alert">
          {state.error}
        </div>
      )}

      <section className="card card-pad">
        <h2 className="text-lg font-semibold text-ink">Product basics</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="product-name">
              Product name *
            </label>
            <input
              id="product-name"
              name="name"
              required
              maxLength={200}
              defaultValue={initial?.name ?? ""}
              placeholder="e.g. Fanuc A06B-6114-H109 Servo Amplifier"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="product-category">
              Category *
            </label>
            <select
              id="product-category"
              name="categorySlug"
              required
              defaultValue={initial?.categorySlug ?? ""}
              className="select"
            >
              <option value="">Select a category…</option>
              {CATALOG_CATEGORIES.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-ink-soft">
              The category decides which dealers are matched to buyer inquiries.
            </p>
          </div>
          <div>
            <label className="label" htmlFor="product-brand">
              Brand
            </label>
            <input
              id="product-brand"
              name="brand"
              maxLength={120}
              defaultValue={initial?.brand ?? ""}
              placeholder="e.g. Siemens, Fanuc, SKF"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="product-slug">
              URL slug{" "}
              <span className="font-normal normal-case tracking-normal">(optional)</span>
            </label>
            <input
              id="product-slug"
              name="slug"
              maxLength={180}
              defaultValue={initial?.slug ?? ""}
              placeholder="auto-generated from the name"
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              className="input font-mono text-[13px]"
            />
            <p className="mt-1 text-[11px] text-ink-soft">
              Lowercase letters, numbers and hyphens. Leave blank to generate from the name.
            </p>
          </div>
          <div>
            <label className="label" htmlFor="product-status">
              Status
            </label>
            <select
              id="product-status"
              name="status"
              defaultValue={initial?.status === "DRAFT" ? "DRAFT" : "PUBLISHED"}
              className="select"
            >
              <option value="PUBLISHED">Published — visible to buyers</option>
              <option value="DRAFT">Draft — hidden from buyers</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="product-short">
              Short description
            </label>
            <textarea
              id="product-short"
              name="shortDescription"
              rows={2}
              maxLength={500}
              defaultValue={initial?.shortDescription ?? ""}
              placeholder="One or two lines shown on product cards and search results."
              className="textarea"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="product-description">
              Full description *
            </label>
            <textarea
              id="product-description"
              name="description"
              rows={8}
              required
              maxLength={20000}
              defaultValue={initial?.description ?? ""}
              placeholder="Describe the product, typical applications, what is included and any buyer guidance…"
              className="textarea"
            />
          </div>
        </div>
      </section>

      <section className="card card-pad">
        <h2 className="text-lg font-semibold text-ink">Specifications &amp; search terms</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="product-specs">
              Specifications
            </label>
            <textarea
              id="product-specs"
              name="specsText"
              rows={6}
              defaultValue={initial?.specsText ?? ""}
              placeholder={"Voltage: 400 V\nPower: 7.5 kW\nProtection: IP65"}
              className="textarea font-mono text-[13px]"
            />
            <p className="mt-1 text-[11px] text-ink-soft">
              One per line as <span className="font-mono">Key: Value</span>. Shown as the spec table.
            </p>
          </div>
          <div>
            <label className="label" htmlFor="product-tags">
              Tags / search keywords
            </label>
            <textarea
              id="product-tags"
              name="tagsText"
              rows={6}
              defaultValue={initial?.tagsText ?? ""}
              placeholder={"servo amplifier, cnc spares, fanuc, obsolete"}
              className="textarea"
            />
            <p className="mt-1 text-[11px] text-ink-soft">
              Comma or newline separated. Used in search and dealer matching.
            </p>
          </div>
        </div>
      </section>

      <section className="card card-pad">
        <h2 className="text-lg font-semibold text-ink">Ordering &amp; merchandising</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label" htmlFor="product-moq">
              Minimum order quantity
            </label>
            <input
              id="product-moq"
              name="moq"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              defaultValue={initial?.moq ?? 1}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="product-unit">
              Unit
            </label>
            <input
              id="product-unit"
              name="unit"
              maxLength={40}
              defaultValue={initial?.unit ?? "units"}
              placeholder="pcs, sets, metres…"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="product-lead">
              Typical lead time (days)
            </label>
            <input
              id="product-lead"
              name="leadTimeDays"
              type="number"
              inputMode="numeric"
              min={0}
              max={3650}
              step={1}
              defaultValue={initial?.leadTimeDays ?? 14}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="product-image">
              Image URL{" "}
              <span className="font-normal normal-case tracking-normal">(optional)</span>
            </label>
            <input
              id="product-image"
              name="imageUrl"
              type="url"
              maxLength={2048}
              defaultValue={initial?.imageUrl ?? ""}
              placeholder="https://…"
              className="input"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-rule bg-paper px-3.5 py-2.5 text-sm text-ink sm:col-span-2 lg:col-span-4">
            <input
              type="checkbox"
              name="featured"
              defaultChecked={initial?.featured ?? false}
              className="h-4 w-4 shrink-0 accent-[#ec740a]"
            />
            <span>
              <span className="font-medium">Featured product</span>
              <span className="ml-1.5 text-xs text-ink-soft">
                Shown in the &ldquo;Featured products&rdquo; section on the homepage.
              </span>
            </span>
          </label>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/products" className="btn btn-outline btn-sm">
          ← Back to products
        </Link>
        <SubmitButton className="btn btn-primary btn-lg" pendingText="Saving product…">
          {isEdit ? "Save changes" : "Create product"}
        </SubmitButton>
      </div>
    </form>
  );
}
