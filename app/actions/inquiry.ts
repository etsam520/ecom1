"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import {
  awardQuote,
  cancelInquiry,
  createInquiry,
  createRequirementInquiry,
  sendThreadMessage,
  submitDealerReview,
  type CreateInquiryItemInput,
} from "@/lib/inquiries";
import { formString, type ActionState } from "@/lib/action-state";

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  console.error(fallback, error);
  return fallback;
}

export async function createInquiryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) {
    return { ok: false, error: "Please sign in to send your inquiry to dealers.", authRequired: true };
  }

  let parsedItems: unknown;
  try {
    parsedItems = JSON.parse(formString(formData, "items") || "[]");
  } catch {
    return { ok: false, error: "Your inquiry list could not be read. Refresh the page and try again." };
  }
  if (!Array.isArray(parsedItems) || parsedItems.length === 0) {
    return { ok: false, error: "Your inquiry list is empty. Add at least one product first." };
  }

  const items: CreateInquiryItemInput[] = [];
  for (const raw of parsedItems) {
    if (!raw || typeof raw !== "object") continue;
    const record = raw as Record<string, unknown>;
    const productId = typeof record.productId === "string" ? record.productId : "";
    const quantity = Number(record.quantity);
    if (!productId) continue;
    items.push({ productId, quantity });
  }
  if (items.length === 0) {
    return { ok: false, error: "Your inquiry list is empty. Add at least one product first." };
  }

  try {
    const result = await createInquiry({
      buyerId: user.id,
      items,
      destinationCountry: formString(formData, "destinationCountry"),
      destinationCity: formString(formData, "destinationCity"),
      requiredBy: formString(formData, "requiredBy") || null,
      budget: formString(formData, "budget"),
      notes: formString(formData, "notes"),
    });
    revalidatePath("/account");
    revalidatePath("/inquiries");
    return {
      ok: true,
      inquiryId: result.id,
      message: `Inquiry ${result.reference} sent to ${result.notifiedDealers} dealer${result.notifiedDealers === 1 ? "" : "s"}. Quotes will appear on your inquiry page.`,
      stamp: Date.now(),
    };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "We could not send your inquiry right now. Please try again.") };
  }
}

export async function createRequirementInquiryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      error: "Please sign in to send your requirement to dealers. Your description is saved on this device while you sign in.",
      authRequired: true,
    };
  }

  try {
    const result = await createRequirementInquiry({
      buyerId: user.id,
      description: formString(formData, "description"),
      destinationCountry: formString(formData, "destinationCountry"),
      destinationCity: formString(formData, "destinationCity"),
      requiredBy: formString(formData, "requiredBy") || null,
      budget: formString(formData, "budget"),
      categorySlug: formString(formData, "category"),
      query: formString(formData, "query"),
    });
    revalidatePath("/account");
    revalidatePath("/inquiries");
    return {
      ok: true,
      inquiryId: result.id,
      message: `Requirement ${result.reference} sent to ${result.notifiedDealers} dealer${result.notifiedDealers === 1 ? "" : "s"}. Quotes will appear on your inquiry page.`,
      stamp: Date.now(),
    };
  } catch (error) {
    return {
      ok: false,
      error: errorMessage(error, "We could not send your requirement right now. Please try again."),
    };
  }
}

export async function awardQuoteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Please sign in again to continue." };

  const quoteId = formString(formData, "quoteId");
  if (!quoteId) return { ok: false, error: "Quote not found." };

  try {
    const result = await awardQuote(user.id, quoteId);
    revalidatePath(`/inquiries/${result.inquiryId}`);
    revalidatePath("/account");
    revalidatePath("/dealer");
    revalidatePath("/dealer/rfqs");
    return {
      ok: true,
      message: `Deal agreed with ${result.dealerName}. They have been notified and can now contact you to finalise the order.`,
      stamp: Date.now(),
    };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "We could not accept that quote. Please try again.") };
  }
}

export async function cancelInquiryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Please sign in again to continue." };
  const inquiryId = formString(formData, "inquiryId");
  if (!inquiryId) return { ok: false, error: "Inquiry not found." };

  try {
    await cancelInquiry(user.id, inquiryId);
    revalidatePath(`/inquiries/${inquiryId}`);
    revalidatePath("/account");
    return { ok: true, message: "Inquiry cancelled. Dealers who quoted have been informed.", stamp: Date.now() };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "We could not cancel this inquiry. Please try again.") };
  }
}

export async function sendMessageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Please sign in again to send a message." };

  const inquiryId = formString(formData, "inquiryId");
  const dealerId = formString(formData, "dealerId");
  const body = formString(formData, "body");
  const surface = formString(formData, "surface");

  try {
    await sendThreadMessage({
      viewer: { id: user.id, role: user.role, dealerId: user.dealerId },
      inquiryId,
      dealerId,
      body,
    });
    revalidatePath(`/inquiries/${inquiryId}`);
    revalidatePath(`/dealer/rfqs/${inquiryId}`);
    if (surface === "buyer") revalidatePath("/account");
    if (surface === "dealer") revalidatePath("/dealer");
    return { ok: true, message: "Message sent.", stamp: Date.now() };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "We could not send your message. Please try again.") };
  }
}

export async function submitReviewAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Please sign in again to leave a review." };

  const inquiryId = formString(formData, "inquiryId");
  const dealerId = formString(formData, "dealerId");
  const rating = Number(formString(formData, "rating"));

  try {
    await submitDealerReview({
      buyerId: user.id,
      inquiryId,
      dealerId,
      rating,
      title: formString(formData, "title"),
      comment: formString(formData, "comment"),
    });
    revalidatePath(`/inquiries/${inquiryId}`);
    revalidatePath("/account");
    revalidatePath(`/dealers/${dealerId}`);
    return { ok: true, message: "Thank you — your review is live on the dealer's profile.", stamp: Date.now() };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "We could not save your review. Please try again.") };
  }
}
