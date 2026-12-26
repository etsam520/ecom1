"use server";

import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { DEALER_VISIBILITY_FIELDS } from "@/lib/catalog";
import { declineRfq, submitQuote, type QuoteItemInput } from "@/lib/inquiries";
import { formBool, formString, type ActionState } from "@/lib/action-state";

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  console.error(fallback, error);
  return fallback;
}

export async function submitQuoteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user || user.role !== "DEALER" || !user.dealerId) {
    return { ok: false, error: "Sign in with a dealer account to submit a quote." };
  }

  const inquiryId = formString(formData, "inquiryId");
  if (!inquiryId) return { ok: false, error: "Quote request not found." };

  let parsedItems: unknown;
  try {
    parsedItems = JSON.parse(formString(formData, "itemsJson") || "[]");
  } catch {
    return { ok: false, error: "Quote lines could not be read. Refresh the page and try again." };
  }
  if (!Array.isArray(parsedItems) || parsedItems.length === 0) {
    return { ok: false, error: "Enter prices for the requested products before submitting." };
  }

  const items: QuoteItemInput[] = [];
  for (const raw of parsedItems) {
    if (!raw || typeof raw !== "object") continue;
    const record = raw as Record<string, unknown>;
    const inquiryItemId = typeof record.inquiryItemId === "string" ? record.inquiryItemId : "";
    if (!inquiryItemId) continue;
    items.push({
      inquiryItemId,
      unitPrice: Number(record.unitPrice),
      availability: typeof record.availability === "string" ? record.availability : "On request",
      condition: typeof record.condition === "string" ? record.condition : "NEW",
      remark: typeof record.remark === "string" ? record.remark : "",
    });
  }

  const validUntil = formString(formData, "validUntil");
  const warrantyRaw = formString(formData, "warrantyMonths");

  try {
    const result = await submitQuote(user.dealerId, inquiryId, {
      currency: formString(formData, "currency"),
      leadTimeDays: Number(formString(formData, "leadTimeDays")),
      validUntil: validUntil || null,
      paymentTerms: formString(formData, "paymentTerms"),
      deliveryTerms: formString(formData, "deliveryTerms"),
      warrantyMonths: warrantyRaw.trim() === "" ? null : Number(warrantyRaw),
      message: formString(formData, "message"),
      items,
    });
    revalidatePath(`/dealer/rfqs/${inquiryId}`);
    revalidatePath("/dealer/rfqs");
    revalidatePath("/dealer");
    const amount = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: result.currency,
      maximumFractionDigits: 2,
    }).format(result.totalAmount);
    return {
      ok: true,
      message: result.isRevision
        ? `Quote ${result.reference} updated — ${amount}. The buyer has been notified.`
        : `Quote ${result.reference} submitted — ${amount}. The buyer has been notified and can now compare offers.`,
      stamp: Date.now(),
    };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "We could not submit your quote. Please try again.") };
  }
}

export async function declineRfqAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user || user.role !== "DEALER" || !user.dealerId) {
    return { ok: false, error: "Sign in with a dealer account to respond to quote requests." };
  }
  const inquiryId = formString(formData, "inquiryId");
  if (!inquiryId) return { ok: false, error: "Quote request not found." };

  try {
    await declineRfq(user.dealerId, inquiryId, formString(formData, "reason"));
    revalidatePath(`/dealer/rfqs/${inquiryId}`);
    revalidatePath("/dealer/rfqs");
    revalidatePath("/dealer");
    return { ok: true, message: "This quote request has been declined. The buyer has been informed.", stamp: Date.now() };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "We could not decline this request. Please try again.") };
  }
}

export async function markDealerNotificationsRead(): Promise<void> {
  const user = await getSessionUser();
  if (!user || user.role !== "DEALER" || !user.dealerId) return;
  const { prisma } = await import("@/lib/prisma");
  await prisma.notification.updateMany({
    where: { dealerId: user.dealerId, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/dealer");
}

export async function markBuyerNotificationsRead(): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const { prisma } = await import("@/lib/prisma");
  await prisma.notification.updateMany({
    where: { userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/account");
}

function splitList(value: string): string[] {
  return [
    ...new Set(
      value
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

export async function updateDealerProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user || user.role !== "DEALER" || !user.dealerId) {
    return { ok: false, error: "Sign in with a dealer account to edit your profile." };
  }
  const { prisma } = await import("@/lib/prisma");
  const dealer = await prisma.dealer.findUnique({ where: { id: user.dealerId } });
  if (!dealer) return { ok: false, error: "Dealer profile not found." };
  if (dealer.source === "FIRMEXPO") {
    return {
      ok: false,
      error: "Your listing is synchronised from FirmExpo and cannot be edited here. Update it on firmexpo.com or contact community@firmexpo.com.",
    };
  }

  const description = formString(formData, "description").trim().slice(0, 20000);
  const logoUrl = formString(formData, "logoUrl").trim().slice(0, 2048);
  const coverImageUrl = formString(formData, "coverImageUrl").trim().slice(0, 2048);
  const website = formString(formData, "website").trim().slice(0, 2048);
  if (description.length < 40) {
    return { ok: false, error: "Write a description of at least 40 characters so buyers know what you supply." };
  }
  for (const [label, url] of [
    ["Logo URL", logoUrl],
    ["Cover image URL", coverImageUrl],
    ["Website", website],
  ] as const) {
    if (url && !/^https?:\/\//i.test(url) && !(url.startsWith("/") && !url.startsWith("//"))) {
      return { ok: false, error: `${label} must start with http:// or https:// (or be a site-relative path).` };
    }
  }

  const categories = formData
    .getAll("categories")
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean);
  const supplyRange = formString(formData, "supplyRange") === "SELECTED_REGION" ? "SELECTED_REGION" : "WORLDWIDE";
  const supplyRegions =
    supplyRange === "SELECTED_REGION"
      ? formData
          .getAll("regions")
          .filter((value): value is string => typeof value === "string")
          .map((value) => value.trim())
          .filter(Boolean)
      : [];

  const visibility: Record<string, boolean> = {};
  for (const field of DEALER_VISIBILITY_FIELDS) {
    visibility[field] = formBool(formData, `vis_${field}`);
  }

  try {
    await prisma.dealer.update({
      where: { id: dealer.id },
      data: {
        companyName: formString(formData, "companyName").trim().slice(0, 220) || dealer.name,
        contactName: formString(formData, "contactName").trim().slice(0, 160),
        contactRole: formString(formData, "contactRole").trim().slice(0, 120),
        phone: formString(formData, "phone").trim().slice(0, 80),
        website,
        address: formString(formData, "address").trim().slice(0, 500),
        description,
        brands: splitList(formString(formData, "brands")).slice(0, 60),
        categories: categories.slice(0, 40),
        highlights: splitList(formString(formData, "highlights")).slice(0, 24),
        logoUrl,
        coverImageUrl,
        supplyRange,
        supplyRegions,
        visibility: visibility as Prisma.InputJsonValue,
      },
    });
    revalidatePath("/dealer/profile");
    revalidatePath("/dealer");
    revalidatePath(`/dealers/${dealer.id}`);
    revalidatePath("/dealers");
    return { ok: true, message: "Profile saved. Buyers now see your updated listing.", stamp: Date.now() };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "We could not save your profile. Please try again.") };
  }
}
