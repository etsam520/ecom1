import { randomBytes } from "crypto";
import type { Prisma, RecipientStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  CURRENCIES,
  QUOTE_CONDITIONS,
  findCategory,
} from "@/lib/catalog";
import { formatCurrency, formatDate, parseStringList, truncate } from "@/lib/format";
import {
  matchDealersForInquiry,
  matchDealersForRequirement,
  type MatchProduct,
} from "@/lib/matching";
import { emailSignature, notifyDealer, notifyUser, recordEmail } from "@/lib/notify";
import { site } from "@/lib/site";

export class InquiryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InquiryError";
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function randomCode(length = 4): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function dateStamp(date = new Date()): string {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
}

async function uniqueReference(prefix: string, exists: (reference: string) => Promise<boolean>): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const reference = `${prefix}-${dateStamp()}-${randomCode(4)}`;
    if (!(await exists(reference))) return reference;
  }
  return `${prefix}-${dateStamp()}-${randomCode(8)}`;
}

function parseOptionalDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed.length === 10 ? `${trimmed}T23:59:59.999Z` : trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

export const inquiryDetailInclude = {
  buyer: {
    select: { id: true, name: true, email: true, company: true, phone: true, country: true },
  },
  items: { orderBy: { id: "asc" } },
  awardedQuote: { select: { id: true, dealerId: true, reference: true, currency: true, totalAmount: true } },
  recipients: {
    include: {
      dealer: {
        select: {
          id: true,
          name: true,
          companyName: true,
          tier: true,
          ratingAvg: true,
          ratingCount: true,
          logoUrl: true,
          contactName: true,
          contactRole: true,
          email: true,
          phone: true,
          website: true,
          address: true,
          source: true,
          categories: true,
          brands: true,
        },
      },
    },
    orderBy: { notifiedAt: "asc" },
  },
  quotes: {
    include: {
      dealer: {
        select: {
          id: true,
          name: true,
          companyName: true,
          tier: true,
          ratingAvg: true,
          ratingCount: true,
          logoUrl: true,
          contactName: true,
          contactRole: true,
          email: true,
          phone: true,
          website: true,
          address: true,
          source: true,
        },
      },
      items: true,
    },
    orderBy: [{ totalAmount: "asc" }, { createdAt: "asc" }],
  },
  messages: {
    include: { sender: { select: { id: true, name: true, role: true } } },
    orderBy: { createdAt: "asc" },
  },
  reviews: true,
} satisfies Prisma.InquiryInclude;

export type InquiryDetail = Prisma.InquiryGetPayload<{ include: typeof inquiryDetailInclude }>;

export type CreateInquiryItemInput = {
  productId: string;
  quantity: number;
  targetPrice?: number | null;
  notes?: string;
};

export type CreateInquiryInput = {
  buyerId: string;
  items: CreateInquiryItemInput[];
  destinationCountry: string;
  destinationCity: string;
  requiredBy?: string | null;
  budget?: string;
  notes?: string;
};

export async function createInquiry(
  input: CreateInquiryInput,
): Promise<{ id: string; reference: string; notifiedDealers: number }> {
  const buyer = await prisma.user.findUnique({
    where: { id: input.buyerId },
    select: { id: true, name: true, email: true, company: true, role: true, isActive: true },
  });
  if (!buyer || !buyer.isActive) throw new InquiryError("Please sign in to send an inquiry.");

  const merged = new Map<string, CreateInquiryItemInput>();
  for (const raw of input.items) {
    const productId = (raw.productId ?? "").trim();
    const quantity = Number(raw.quantity);
    if (!productId) continue;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1_000_000) {
      throw new InquiryError("Each quantity must be a whole number between 1 and 1,000,000.");
    }
    const existing = merged.get(productId);
    if (existing) {
      existing.quantity = Math.min(1_000_000, existing.quantity + quantity);
    } else {
      merged.set(productId, {
        productId,
        quantity,
        targetPrice:
          typeof raw.targetPrice === "number" && Number.isFinite(raw.targetPrice) && raw.targetPrice > 0
            ? round2(raw.targetPrice)
            : null,
        notes: (raw.notes ?? "").trim().slice(0, 500),
      });
    }
  }
  if (merged.size === 0) throw new InquiryError("Select at least one product before sending an inquiry.");
  if (merged.size > 50) throw new InquiryError("An inquiry can include at most 50 products.");

  const country = (input.destinationCountry ?? "").trim().slice(0, 120);
  const city = (input.destinationCity ?? "").trim().slice(0, 120);
  if (!country) throw new InquiryError("Enter the destination country for delivery.");
  if (!city) throw new InquiryError("Enter the destination city for delivery.");
  const notes = (input.notes ?? "").trim().slice(0, 3000);
  const budget = (input.budget ?? "").trim().slice(0, 160);
  const requiredBy = parseOptionalDate(input.requiredBy);
  if (input.requiredBy && input.requiredBy.trim() && !requiredBy) {
    throw new InquiryError("Enter a valid required-by date.");
  }
  if (requiredBy && requiredBy.getTime() < Date.now() - 24 * 60 * 60 * 1000) {
    throw new InquiryError("The required-by date cannot be in the past.");
  }

  const productIds = [...merged.keys()];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, status: "PUBLISHED" },
  });
  const productById = new Map(products.map((product) => [product.id, product]));
  for (const productId of productIds) {
    if (!productById.has(productId)) {
      throw new InquiryError("One of the selected products is no longer available. Remove it and try again.");
    }
  }

  const matchProducts: MatchProduct[] = products.map((product) => ({
    name: product.name,
    category: product.category,
    categorySlug: product.categorySlug,
    brand: product.brand,
    tags: parseStringList(product.tags),
  }));

  const matched = await matchDealersForInquiry(matchProducts);
  if (matched.length === 0) {
    throw new InquiryError(
      "No active dealers are listed for these product categories yet. Please contact community@firmexpo.com and we will route your requirement.",
    );
  }

  const deduped = products
    .map((product) => ({ product, input: merged.get(product.id)! }))
    .sort((a, b) => a.product.name.localeCompare(b.product.name));

  const title =
    deduped.length === 1
      ? deduped[0].product.name
      : `${deduped[0].product.name} + ${deduped.length - 1} more`;

  const reference = await uniqueReference("RFQ", async (ref) => {
    const found = await prisma.inquiry.findUnique({ where: { reference: ref }, select: { id: true } });
    return Boolean(found);
  });

  const buyerLabel = buyer.company ? `${buyer.name} (${buyer.company})` : buyer.name;
  const requiredByLabel = requiredBy ? formatDate(requiredBy) : "Flexible";

  const created = await prisma.$transaction(async (tx) => {
    const inquiry = await tx.inquiry.create({
      data: {
        reference,
        buyerId: buyer.id,
        title: title.slice(0, 240),
        destinationCountry: country,
        destinationCity: city,
        requiredBy,
        budget,
        notes,
        status: "OPEN",
        items: {
          create: deduped.map(({ product, input: item }) => ({
            productId: product.id,
            productName: product.name,
            productSlug: product.slug,
            category: product.category,
            categorySlug: product.categorySlug,
            brand: product.brand,
            quantity: item.quantity,
            unit: product.unit,
            targetPrice: item.targetPrice ?? null,
            notes: item.notes ?? "",
          })),
        },
      },
    });

    const itemLines = deduped
      .map(
        ({ product, input: item }) =>
          `• ${product.name} — ${item.quantity.toLocaleString("en-US")} ${product.unit}${
            item.notes ? ` (${item.notes})` : ""
          }`,
      )
      .join("\n");

    for (const match of matched) {
      await tx.inquiryRecipient.create({
        data: {
          inquiryId: inquiry.id,
          dealerId: match.dealer.id,
          status: "NOTIFIED",
          matchScore: match.score,
          matchReasons: match.reasons,
          notifiedAt: new Date(),
        },
      });

      await notifyDealer(
        match.dealer.id,
        {
          type: "INQUIRY_ASSIGNED",
          title: `New quote request ${reference}`,
          body: `${buyerLabel} requested quotes for ${deduped.length} product${deduped.length === 1 ? "" : "s"} delivered to ${city}, ${country}. Review the requirement and send your quote.`,
          link: `/dealer/rfqs/${inquiry.id}`,
        },
        tx,
      );

      await recordEmail(
        {
          to: match.dealer.email,
          toName: match.dealer.contactName || match.dealer.name,
          subject: `[${reference}] New quote request for ${deduped.length} product${deduped.length === 1 ? "" : "s"} — ${match.dealer.name}`,
          kind: "INQUIRY_ASSIGNED",
          body: [
            `Hello ${match.dealer.contactName || match.dealer.name},`,
            "",
            `A buyer on ${site.name} selected products you supply and would like a quote.`,
            "",
            `RFQ reference: ${reference}`,
            `Buyer: ${buyerLabel}`,
            `Delivery: ${city}, ${country}`,
            `Required by: ${requiredByLabel}`,
            "",
            "Requested products:",
            itemLines,
            "",
            notes ? `Buyer notes: ${notes}` : "",
            "",
            `Review the requirement and submit your quote: ${site.url}/dealer/rfqs/${inquiry.id}`,
            "Use this email address to sign in to, or claim, your dealer account.",
            emailSignature(),
          ]
            .filter((line) => line !== undefined)
            .join("\n"),
        },
        tx,
      );
    }

    return inquiry;
  });

  return { id: created.id, reference: created.reference, notifiedDealers: matched.length };
}

export type CreateRequirementInput = {
  buyerId: string;
  description: string;
  destinationCountry: string;
  destinationCity: string;
  requiredBy?: string | null;
  budget?: string;
  categorySlug?: string;
  query?: string;
};

export async function createRequirementInquiry(
  input: CreateRequirementInput,
): Promise<{ id: string; reference: string; notifiedDealers: number }> {
  const buyer = await prisma.user.findUnique({
    where: { id: input.buyerId },
    select: { id: true, name: true, email: true, company: true, role: true, isActive: true },
  });
  if (!buyer || !buyer.isActive) throw new InquiryError("Please sign in to send an inquiry.");

  const description = (input.description ?? "").trim().slice(0, 2500);
  if (description.length < 10) {
    throw new InquiryError(
      "Describe your requirement in at least 10 characters so dealers can quote accurately.",
    );
  }

  const country = (input.destinationCountry ?? "").trim().slice(0, 120);
  const city = (input.destinationCity ?? "").trim().slice(0, 120);
  if (!country) throw new InquiryError("Enter the destination country for delivery.");
  if (!city) throw new InquiryError("Enter the destination city for delivery.");
  const budget = (input.budget ?? "").trim().slice(0, 160);
  const requiredBy = parseOptionalDate(input.requiredBy);
  if (input.requiredBy && input.requiredBy.trim() && !requiredBy) {
    throw new InquiryError("Enter a valid required-by date.");
  }
  if (requiredBy && requiredBy.getTime() < Date.now() - 24 * 60 * 60 * 1000) {
    throw new InquiryError("The required-by date cannot be in the past.");
  }

  const category = findCategory(input.categorySlug);
  const matched = await matchDealersForRequirement({
    description,
    categorySlug: category?.slug ?? null,
    query: (input.query ?? "").trim().slice(0, 200),
  });
  if (matched.length === 0) {
    throw new InquiryError(
      "No active dealers are listed yet. Please contact community@firmexpo.com and we will route your requirement.",
    );
  }

  const firstLine =
    description
      .split(/\r?\n/)
      .map((line) => line.replace(/\s+/g, " ").trim())
      .find(Boolean) ?? description;
  const title = truncate(firstLine, 110);
  const itemName = `Requirement: ${truncate(firstLine, 170)}`;
  const itemCategory = category?.name ?? "Custom requirement";
  const itemNotes =
    description.length > 500 ? `${description.slice(0, 499).trimEnd()}…` : description;

  const reference = await uniqueReference("RFQ", async (ref) => {
    const found = await prisma.inquiry.findUnique({ where: { reference: ref }, select: { id: true } });
    return Boolean(found);
  });

  const buyerLabel = buyer.company ? `${buyer.name} (${buyer.company})` : buyer.name;
  const requiredByLabel = requiredBy ? formatDate(requiredBy) : "Flexible";

  const created = await prisma.$transaction(async (tx) => {
    const inquiry = await tx.inquiry.create({
      data: {
        reference,
        buyerId: buyer.id,
        title: title.slice(0, 240),
        destinationCountry: country,
        destinationCity: city,
        requiredBy,
        budget,
        notes: description,
        status: "OPEN",
        items: {
          create: [
            {
              productId: null,
              productName: itemName.slice(0, 200),
              productSlug: "",
              category: itemCategory,
              categorySlug: category?.slug ?? "",
              brand: "",
              quantity: 1,
              unit: "lot",
              targetPrice: null,
              notes: itemNotes,
            },
          ],
        },
      },
    });

    for (const match of matched) {
      await tx.inquiryRecipient.create({
        data: {
          inquiryId: inquiry.id,
          dealerId: match.dealer.id,
          status: "NOTIFIED",
          matchScore: match.score,
          matchReasons: match.reasons,
          notifiedAt: new Date(),
        },
      });

      await notifyDealer(
        match.dealer.id,
        {
          type: "INQUIRY_ASSIGNED",
          title: `New requirement ${reference}`,
          body: `${buyerLabel} described a requirement for delivery to ${city}, ${country}. Review it and send your quote if you can supply.`,
          link: `/dealer/rfqs/${inquiry.id}`,
        },
        tx,
      );

      await recordEmail(
        {
          to: match.dealer.email,
          toName: match.dealer.contactName || match.dealer.name,
          subject: `[${reference}] New buyer requirement — ${match.dealer.name}`,
          kind: "INQUIRY_ASSIGNED",
          body: [
            `Hello ${match.dealer.contactName || match.dealer.name},`,
            "",
            `A buyer on ${site.name} could not find a matching catalog product and described their requirement instead. Review it and send a quote if you can supply.`,
            "",
            `RFQ reference: ${reference}`,
            `Buyer: ${buyerLabel}`,
            `Delivery: ${city}, ${country}`,
            `Required by: ${requiredByLabel}`,
            "",
            "Requirement:",
            description,
            "",
            `Review the requirement and submit your quote: ${site.url}/dealer/rfqs/${inquiry.id}`,
            "Use this email address to sign in to, or claim, your dealer account.",
            emailSignature(),
          ].join("\n"),
        },
        tx,
      );
    }

    return inquiry;
  });

  return { id: created.id, reference: created.reference, notifiedDealers: matched.length };
}

export async function getInquiryForViewer(
  inquiryId: string,
  viewer: { id: string; role: string },
): Promise<InquiryDetail | null> {
  const inquiry = await prisma.inquiry.findUnique({
    where: { id: inquiryId },
    include: inquiryDetailInclude,
  });
  if (!inquiry) return null;
  if (viewer.role === "ADMIN") return inquiry;
  if (viewer.role === "BUYER" && inquiry.buyerId === viewer.id) return inquiry;
  return null;
}

export async function getBuyerInquiries(buyerId: string) {
  return prisma.inquiry.findMany({
    where: { buyerId },
    orderBy: { createdAt: "desc" },
    include: {
      items: { select: { id: true, productName: true, quantity: true, unit: true } },
      _count: { select: { quotes: true, recipients: true } },
      awardedQuote: {
        select: {
          id: true,
          currency: true,
          totalAmount: true,
          dealer: { select: { id: true, name: true } },
        },
      },
    },
  });
}

export async function getAllInquiries() {
  return prisma.inquiry.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      buyer: { select: { id: true, name: true, email: true, company: true } },
      items: { select: { id: true, productName: true, quantity: true, unit: true } },
      _count: { select: { quotes: true, recipients: true } },
      awardedQuote: {
        select: {
          id: true,
          dealer: { select: { id: true, name: true } },
        },
      },
    },
  });
}

export async function markRfqViewed(inquiryId: string, dealerId: string): Promise<void> {
  await prisma.inquiryRecipient.updateMany({
    where: { inquiryId, dealerId, status: "NOTIFIED" },
    data: { status: "VIEWED", viewedAt: new Date() },
  });
}

export type QuoteItemInput = {
  inquiryItemId: string;
  unitPrice: number;
  availability: string;
  condition: string;
  remark?: string;
};

export type SubmitQuoteInput = {
  currency: string;
  leadTimeDays: number;
  validUntil?: string | null;
  paymentTerms?: string;
  deliveryTerms?: string;
  warrantyMonths?: number | null;
  message?: string;
  items: QuoteItemInput[];
};

export async function submitQuote(
  dealerId: string,
  inquiryId: string,
  input: SubmitQuoteInput,
): Promise<{ quoteId: string; reference: string; isRevision: boolean; totalAmount: number; currency: string }> {
  const recipient = await prisma.inquiryRecipient.findUnique({
    where: { inquiryId_dealerId: { inquiryId, dealerId } },
    include: {
      inquiry: {
        include: {
          buyer: { select: { id: true, name: true, email: true, company: true } },
          items: true,
        },
      },
      dealer: { select: { id: true, name: true, companyName: true, contactName: true, email: true } },
    },
  });
  if (!recipient) throw new InquiryError("This quote request was not sent to your dealership.");
  if (recipient.inquiry.status !== "OPEN") {
    throw new InquiryError("This quote request is no longer open for new quotes.");
  }

  const currency = (input.currency ?? "").toUpperCase();
  if (!(CURRENCIES as readonly string[]).includes(currency)) {
    throw new InquiryError("Choose a valid currency for your quote.");
  }
  const leadTimeDays = Number(input.leadTimeDays);
  if (!Number.isInteger(leadTimeDays) || leadTimeDays < 0 || leadTimeDays > 3650) {
    throw new InquiryError("Lead time must be a whole number of days between 0 and 3650.");
  }
  const validUntil = parseOptionalDate(input.validUntil);
  if (input.validUntil && input.validUntil.trim() && !validUntil) {
    throw new InquiryError("Enter a valid quote validity date.");
  }
  if (validUntil && validUntil.getTime() < Date.now() - 24 * 60 * 60 * 1000) {
    throw new InquiryError("The quote validity date cannot be in the past.");
  }
  let warrantyMonths: number | null = null;
  if (input.warrantyMonths !== null && input.warrantyMonths !== undefined && String(input.warrantyMonths) !== "") {
    const parsed = Number(input.warrantyMonths);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 240) {
      throw new InquiryError("Warranty must be a whole number of months between 0 and 240.");
    }
    warrantyMonths = parsed;
  }
  const paymentTerms = (input.paymentTerms ?? "").trim().slice(0, 200);
  const deliveryTerms = (input.deliveryTerms ?? "").trim().slice(0, 120);
  const message = (input.message ?? "").trim().slice(0, 3000);

  const inquiryItems = recipient.inquiry.items;
  const inputByItem = new Map(input.items.map((item) => [item.inquiryItemId, item]));
  const allowedConditions = new Set(QUOTE_CONDITIONS.map((c) => c.value as string));

  const preparedItems: {
    inquiryItemId: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    availability: string;
    condition: string;
    remark: string;
  }[] = [];

  for (const inquiryItem of inquiryItems) {
    const raw = inputByItem.get(inquiryItem.id);
    if (!raw) {
      throw new InquiryError(`Enter a unit price for “${inquiryItem.productName}”.`);
    }
    const unitPrice = Number(raw.unitPrice);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0 || unitPrice > 1_000_000_000_000) {
      throw new InquiryError(`Enter a valid unit price greater than zero for “${inquiryItem.productName}”.`);
    }
    const condition = allowedConditions.has(raw.condition) ? raw.condition : "NEW";
    const availability = (raw.availability ?? "").trim().slice(0, 80) || "On request";
    preparedItems.push({
      inquiryItemId: inquiryItem.id,
      unitPrice: round2(unitPrice),
      quantity: inquiryItem.quantity,
      lineTotal: round2(unitPrice * inquiryItem.quantity),
      availability,
      condition,
      remark: (raw.remark ?? "").trim().slice(0, 500),
    });
  }

  const totalAmount = round2(preparedItems.reduce((sum, item) => sum + item.lineTotal, 0));
  const existing = await prisma.quote.findUnique({
    where: { inquiryId_dealerId: { inquiryId, dealerId } },
    select: { id: true, reference: true, status: true },
  });
  if (existing && existing.status === "ACCEPTED") {
    throw new InquiryError("This quote has already been accepted and cannot be changed.");
  }

  const reference =
    existing?.reference ??
    (await uniqueReference("QT", async (ref) => {
      const found = await prisma.quote.findUnique({ where: { reference: ref }, select: { id: true } });
      return Boolean(found);
    }));

  const dealerLabel = recipient.dealer.name;
  const now = new Date();

  const quoteId = await prisma.$transaction(async (tx) => {
    let id: string;
    if (existing) {
      await tx.quote.update({
        where: { id: existing.id },
        data: {
          currency,
          totalAmount,
          leadTimeDays,
          validUntil,
          paymentTerms,
          deliveryTerms,
          warrantyMonths,
          message,
          status: "SUBMITTED",
        },
      });
      await tx.quoteItem.deleteMany({ where: { quoteId: existing.id } });
      await tx.quoteItem.createMany({
        data: preparedItems.map((item) => ({ ...item, quoteId: existing.id })),
      });
      id = existing.id;
    } else {
      const quote = await tx.quote.create({
        data: {
          reference,
          inquiryId,
          dealerId,
          currency,
          totalAmount,
          leadTimeDays,
          validUntil,
          paymentTerms,
          deliveryTerms,
          warrantyMonths,
          message,
          status: "SUBMITTED",
          items: { create: preparedItems },
        },
      });
      id = quote.id;
    }

    await tx.inquiryRecipient.update({
      where: { inquiryId_dealerId: { inquiryId, dealerId } },
      data: {
        status: "QUOTED",
        respondedAt: now,
        viewedAt: recipient.viewedAt ?? now,
      },
    });

    const amountLabel = formatCurrency(totalAmount, currency);
    const isRevision = Boolean(existing);
    await notifyUser(
      recipient.inquiry.buyer.id,
      {
        type: isRevision ? "QUOTE_REVISED" : "QUOTE_RECEIVED",
        title: `${isRevision ? "Quote revised" : "New quote received"} · ${recipient.inquiry.reference}`,
        body: `${dealerLabel} ${isRevision ? "updated their offer" : "sent an offer"} at ${amountLabel} with a ${leadTimeDays}-day lead time.`,
        link: `/inquiries/${inquiryId}`,
      },
      tx,
    );

    await recordEmail(
      {
        to: recipient.inquiry.buyer.email,
        toName: recipient.inquiry.buyer.name,
        subject: `[${recipient.inquiry.reference}] ${isRevision ? "Revised" : "New"} quote from ${dealerLabel} — ${amountLabel}`,
        kind: isRevision ? "QUOTE_REVISED" : "QUOTE_RECEIVED",
        body: [
          `Hello ${recipient.inquiry.buyer.name},`,
          "",
          `${dealerLabel} ${isRevision ? "revised their quote" : "submitted a quote"} for your request ${recipient.inquiry.reference}.`,
          "",
          `Quote reference: ${reference}`,
          `Total: ${amountLabel} (${currency})`,
          `Lead time: ${leadTimeDays} days`,
          validUntil ? `Valid until: ${formatDate(validUntil)}` : "",
          deliveryTerms ? `Delivery terms: ${deliveryTerms}` : "",
          paymentTerms ? `Payment terms: ${paymentTerms}` : "",
          message ? `Dealer message: ${message}` : "",
          "",
          `Compare quotes and make a deal: ${site.url}/inquiries/${inquiryId}`,
          emailSignature(),
        ]
          .filter(Boolean)
          .join("\n"),
      },
      tx,
    );

    return id;
  });

  return { quoteId, reference, isRevision: Boolean(existing), totalAmount, currency };
}

export async function declineRfq(
  dealerId: string,
  inquiryId: string,
  reason?: string,
): Promise<void> {
  const recipient = await prisma.inquiryRecipient.findUnique({
    where: { inquiryId_dealerId: { inquiryId, dealerId } },
    include: {
      dealer: { select: { name: true } },
      inquiry: { include: { buyer: { select: { id: true, name: true, email: true } } } },
    },
  });
  if (!recipient) throw new InquiryError("This quote request was not sent to your dealership.");
  if (recipient.inquiry.status !== "OPEN") {
    throw new InquiryError("This quote request is no longer open.");
  }

  const cleanReason = (reason ?? "").trim().slice(0, 500);
  await prisma.$transaction(async (tx) => {
    await tx.inquiryRecipient.update({
      where: { inquiryId_dealerId: { inquiryId, dealerId } },
      data: { status: "DECLINED", respondedAt: new Date(), viewedAt: recipient.viewedAt ?? new Date() },
    });
    await tx.quote.updateMany({
      where: { inquiryId, dealerId, status: "SUBMITTED" },
      data: { status: "WITHDRAWN" },
    });
    await notifyUser(
      recipient.inquiry.buyer.id,
      {
        type: "QUOTE_DECLINED",
        title: `Dealer declined · ${recipient.inquiry.reference}`,
        body: `${recipient.dealer.name} will not quote this request.${cleanReason ? ` Reason: ${cleanReason}` : ""}`,
        link: `/inquiries/${inquiryId}`,
      },
      tx,
    );
    await recordEmail(
      {
        to: recipient.inquiry.buyer.email,
        toName: recipient.inquiry.buyer.name,
        subject: `[${recipient.inquiry.reference}] ${recipient.dealer.name} declined to quote`,
        kind: "QUOTE_DECLINED",
        body: [
          `Hello ${recipient.inquiry.buyer.name},`,
          "",
          `${recipient.dealer.name} has declined to quote your request ${recipient.inquiry.reference}.`,
          cleanReason ? `Reason from dealer: ${cleanReason}` : "",
          "",
          "Other dealers are still reviewing your request. You can track responses here:",
          `${site.url}/inquiries/${inquiryId}`,
          emailSignature(),
        ]
          .filter(Boolean)
          .join("\n"),
      },
      tx,
    );
  });
}

export async function awardQuote(
  buyerId: string,
  quoteId: string,
): Promise<{ inquiryId: string; reference: string; dealerName: string; quoteReference: string }> {
  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: {
      dealer: { select: { id: true, name: true, contactName: true, email: true } },
      inquiry: {
        include: {
          buyer: { select: { id: true, name: true, email: true, company: true } },
          items: { select: { productName: true, quantity: true } },
        },
      },
    },
  });
  if (!quote) throw new InquiryError("That quote could not be found.");
  if (quote.inquiry.buyerId !== buyerId) throw new InquiryError("You can only accept quotes on your own inquiries.");
  if (quote.inquiry.status !== "OPEN") throw new InquiryError("This inquiry is already closed.");
  if (quote.status !== "SUBMITTED") throw new InquiryError("Only an active submitted quote can be accepted.");

  const { inquiry, dealer } = quote;
  const amountLabel = formatCurrency(quote.totalAmount, quote.currency);
  const quoteSummary = quote.inquiry.items
    .map((item) => `• ${item.productName} × ${item.quantity}`)
    .join("\n");

  await prisma.$transaction(async (tx) => {
    await tx.quote.update({ where: { id: quote.id }, data: { status: "ACCEPTED" } });
    await tx.quote.updateMany({
      where: { inquiryId: inquiry.id, id: { not: quote.id }, status: "SUBMITTED" },
      data: { status: "REJECTED" },
    });
    await tx.inquiry.update({
      where: { id: inquiry.id },
      data: { status: "AWARDED", awardedQuoteId: quote.id, closedAt: new Date() },
    });
    await tx.inquiryRecipient.update({
      where: { inquiryId_dealerId: { inquiryId: inquiry.id, dealerId: dealer.id } },
      data: { status: "AWARDED", respondedAt: new Date() },
    });
    const others: RecipientStatus[] = ["NOTIFIED", "VIEWED", "QUOTED"];
    await tx.inquiryRecipient.updateMany({
      where: { inquiryId: inquiry.id, dealerId: { not: dealer.id }, status: { in: others } },
      data: { status: "NOT_SELECTED" },
    });

    await notifyDealer(
      dealer.id,
      {
        type: "DEAL_AWARDED",
        title: `Deal agreed · ${inquiry.reference}`,
        body: `${inquiry.buyer.name}${inquiry.buyer.company ? ` (${inquiry.buyer.company})` : ""} accepted your quote ${quote.reference} for ${amountLabel}. Contact the buyer to finalise the order.`,
        link: `/dealer/rfqs/${inquiry.id}`,
      },
      tx,
    );
    await notifyUser(
      inquiry.buyer.id,
      {
        type: "DEAL_AWARDED",
        title: `Deal agreed with ${dealer.name}`,
        body: `You accepted quote ${quote.reference} for ${amountLabel}. ${dealer.name} has been informed and will contact you to finalise the order.`,
        link: `/inquiries/${inquiry.id}`,
      },
      tx,
    );

    await recordEmail(
      {
        to: dealer.email,
        toName: dealer.contactName || dealer.name,
        subject: `[${inquiry.reference}] Deal agreed — your quote ${quote.reference} was accepted`,
        kind: "DEAL_AWARDED",
        body: [
          `Hello ${dealer.contactName || dealer.name},`,
          "",
          `Good news — ${inquiry.buyer.name}${inquiry.buyer.company ? ` (${inquiry.buyer.company})` : ""} accepted your quote ${quote.reference} for ${amountLabel}.`,
          "",
          "Requested products:",
          quoteSummary,
          "",
          "Buyer contact:",
          `Name: ${inquiry.buyer.name}`,
          `Email: ${inquiry.buyer.email}`,
          "",
          `Delivery: ${inquiry.destinationCity}, ${inquiry.destinationCountry}`,
          inquiry.requiredBy ? `Required by: ${formatDate(inquiry.requiredBy)}` : "",
          "",
          "The buyer has been notified. Please contact them to confirm the order, payment and shipping.",
          `${site.url}/dealer/rfqs/${inquiry.id}`,
          emailSignature(),
        ]
          .filter(Boolean)
          .join("\n"),
      },
      tx,
    );

    const losingQuotes = await tx.quote.findMany({
      where: { inquiryId: inquiry.id, id: { not: quote.id }, status: "REJECTED" },
      include: { dealer: { select: { id: true, name: true, email: true, contactName: true } } },
    });
    for (const losing of losingQuotes) {
      await notifyDealer(
        losing.dealer.id,
        {
          type: "DEAL_LOST",
          title: `Inquiry ${inquiry.reference} awarded to another dealer`,
          body: `The buyer selected a different quote for this request. Thank you for quoting — we will keep sending you matching inquiries.`,
          link: `/dealer/rfqs/${inquiry.id}`,
        },
        tx,
      );
      await recordEmail(
        {
          to: losing.dealer.email,
          toName: losing.dealer.contactName || losing.dealer.name,
          subject: `[${inquiry.reference}] The buyer selected another quote`,
          kind: "DEAL_LOST",
          body: [
            `Hello ${losing.dealer.contactName || losing.dealer.name},`,
            "",
            `Thank you for quoting ${inquiry.reference}. The buyer has chosen another offer for this inquiry.`,
            "We will keep notifying you of new quote requests that match your product lines.",
            emailSignature(),
          ].join("\n"),
        },
        tx,
      );
    }

    await recordEmail(
      {
        to: inquiry.buyer.email,
        toName: inquiry.buyer.name,
        subject: `[${inquiry.reference}] Deal agreed with ${dealer.name} — ${amountLabel}`,
        kind: "DEAL_AWARDED_BUYER",
        body: [
          `Hello ${inquiry.buyer.name},`,
          "",
          `Your deal with ${dealer.name} is confirmed on ${site.name}.`,
          "",
          `Request: ${inquiry.reference}`,
          `Quote: ${quote.reference}`,
          `Agreed amount: ${amountLabel}`,
          `Lead time: ${quote.leadTimeDays} days`,
          "",
          "Dealer contact:",
          `Company: ${dealer.name}`,
          dealer.contactName ? `Contact: ${dealer.contactName}` : "",
          `Email: ${dealer.email}`,
          "",
          "Next step: the dealer will contact you to finalise payment, shipping and delivery. No payment is taken on FirmExpo Ecom.",
          `${site.url}/inquiries/${inquiry.id}`,
          emailSignature(),
        ]
          .filter(Boolean)
          .join("\n"),
      },
      tx,
    );
  });

  return {
    inquiryId: inquiry.id,
    reference: inquiry.reference,
    dealerName: dealer.name,
    quoteReference: quote.reference,
  };
}

export async function cancelInquiry(buyerId: string, inquiryId: string): Promise<void> {
  const inquiry = await prisma.inquiry.findUnique({
    where: { id: inquiryId },
    include: {
      buyer: { select: { id: true, name: true, email: true } },
      quotes: {
        where: { status: "SUBMITTED" },
        include: { dealer: { select: { id: true, name: true, email: true, contactName: true } } },
      },
    },
  });
  if (!inquiry) throw new InquiryError("Inquiry not found.");
  if (inquiry.buyerId !== buyerId) throw new InquiryError("You can only cancel your own inquiries.");
  if (inquiry.status !== "OPEN") throw new InquiryError("Only open inquiries can be cancelled.");

  await prisma.$transaction(async (tx) => {
    await tx.inquiry.update({
      where: { id: inquiry.id },
      data: { status: "CANCELLED", closedAt: new Date() },
    });
    await tx.quote.updateMany({
      where: { inquiryId: inquiry.id, status: "SUBMITTED" },
      data: { status: "WITHDRAWN" },
    });
    const openStatuses: RecipientStatus[] = ["NOTIFIED", "VIEWED", "QUOTED"];
    await tx.inquiryRecipient.updateMany({
      where: { inquiryId: inquiry.id, status: { in: openStatuses } },
      data: { status: "NOT_SELECTED" },
    });
    for (const quote of inquiry.quotes) {
      await notifyDealer(
        quote.dealer.id,
        {
          type: "DEAL_LOST",
          title: `Inquiry ${inquiry.reference} was cancelled`,
          body: `${inquiry.buyer.name} cancelled this quote request before choosing a dealer.`,
          link: `/dealer/rfqs/${inquiry.id}`,
        },
        tx,
      );
      await recordEmail(
        {
          to: quote.dealer.email,
          toName: quote.dealer.contactName || quote.dealer.name,
          subject: `[${inquiry.reference}] Quote request cancelled by the buyer`,
          kind: "INQUIRY_CANCELLED",
          body: [
            `Hello ${quote.dealer.contactName || quote.dealer.name},`,
            "",
            `${inquiry.buyer.name} has cancelled the quote request ${inquiry.reference}. Your quote is no longer active.`,
            emailSignature(),
          ].join("\n"),
        },
        tx,
      );
    }
  });
}

export type ThreadMessage = {
  id: string;
  inquiryId: string;
  dealerId: string;
  senderRole: "BUYER" | "DEALER";
  senderUserId: string;
  body: string;
  createdAt: Date;
  sender: { id: string; name: string; role: string };
};

export async function sendThreadMessage(input: {
  viewer: { id: string; role: string; dealerId?: string | null };
  inquiryId: string;
  dealerId: string;
  body: string;
}): Promise<ThreadMessage> {
  const body = (input.body ?? "").trim().slice(0, 2000);
  if (!body) throw new InquiryError("Write a message before sending.");

  const inquiry = await prisma.inquiry.findUnique({
    where: { id: input.inquiryId },
    include: {
      buyer: { select: { id: true, name: true, email: true, company: true } },
      awardedQuote: { select: { dealerId: true } },
    },
  });
  if (!inquiry) throw new InquiryError("Inquiry not found.");

  let senderRole: "BUYER" | "DEALER";
  if (input.viewer.role === "BUYER") {
    if (inquiry.buyerId !== input.viewer.id) throw new InquiryError("You cannot message on this inquiry.");
    const recipient = await prisma.inquiryRecipient.findUnique({
      where: { inquiryId_dealerId: { inquiryId: inquiry.id, dealerId: input.dealerId } },
      select: { id: true },
    });
    if (!recipient) throw new InquiryError("That dealer was not invited to this inquiry.");
    if (inquiry.status !== "OPEN" && inquiry.awardedQuote?.dealerId !== input.dealerId) {
      throw new InquiryError("This inquiry is closed. Messaging is only available for the agreed dealer.");
    }
    senderRole = "BUYER";
  } else if (input.viewer.role === "DEALER") {
    if (!input.viewer.dealerId || input.viewer.dealerId !== input.dealerId) {
      throw new InquiryError("You can only message buyers on your own quote requests.");
    }
    const recipient = await prisma.inquiryRecipient.findUnique({
      where: { inquiryId_dealerId: { inquiryId: inquiry.id, dealerId: input.dealerId } },
      select: { id: true },
    });
    if (!recipient) throw new InquiryError("This quote request was not sent to your dealership.");
    if (inquiry.status !== "OPEN" && inquiry.awardedQuote?.dealerId !== input.dealerId) {
      throw new InquiryError("This inquiry is closed.");
    }
    senderRole = "DEALER";
  } else {
    throw new InquiryError("Unsupported account for messaging.");
  }

  const dealer = await prisma.dealer.findUnique({
    where: { id: input.dealerId },
    select: { id: true, name: true, contactName: true, email: true },
  });
  if (!dealer) throw new InquiryError("Dealer not found.");

  const message = await prisma.$transaction(async (tx) => {
    const created = await tx.message.create({
      data: {
        inquiryId: inquiry.id,
        dealerId: dealer.id,
        senderRole,
        senderUserId: input.viewer.id,
        body,
      },
      include: { sender: { select: { id: true, name: true, role: true } } },
    });

    if (senderRole === "BUYER") {
      await notifyDealer(
        dealer.id,
        {
          type: "MESSAGE_RECEIVED",
          title: `New message on ${inquiry.reference}`,
          body: `${inquiry.buyer.name}: ${body.slice(0, 160)}`,
          link: `/dealer/rfqs/${inquiry.id}`,
        },
        tx,
      );
    } else {
      await notifyUser(
        inquiry.buyerId,
        {
          type: "MESSAGE_RECEIVED",
          title: `New message from ${dealer.name}`,
          body: body.slice(0, 200),
          link: `/inquiries/${inquiry.id}`,
        },
        tx,
      );
    }

    return created;
  });

  return message;
}

export async function submitDealerReview(input: {
  buyerId: string;
  inquiryId: string;
  dealerId: string;
  rating: number;
  title?: string;
  comment: string;
}): Promise<{ reviewId: string }> {
  const inquiry = await prisma.inquiry.findUnique({
    where: { id: input.inquiryId },
    include: {
      buyer: { select: { id: true, name: true } },
      awardedQuote: { select: { dealerId: true, reference: true } },
      reviews: { where: { dealerId: input.dealerId }, select: { id: true } },
    },
  });
  if (!inquiry) throw new InquiryError("Inquiry not found.");
  if (inquiry.buyerId !== input.buyerId) throw new InquiryError("You can only review dealers from your own inquiries.");
  if (inquiry.status !== "AWARDED" || inquiry.awardedQuote?.dealerId !== input.dealerId) {
    throw new InquiryError("You can review a dealer once you have agreed a deal with them on this inquiry.");
  }
  if (inquiry.reviews.length > 0) {
    throw new InquiryError("You have already reviewed this dealer for this deal.");
  }

  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new InquiryError("Choose a star rating from 1 to 5.");
  }
  const comment = (input.comment ?? "").trim().slice(0, 3000);
  if (comment.length < 10) throw new InquiryError("Write at least a short review (10 characters or more).");
  const title = (input.title ?? "").trim().slice(0, 160);

  const dealer = await prisma.dealer.findUnique({
    where: { id: input.dealerId },
    select: { id: true, name: true },
  });
  if (!dealer) throw new InquiryError("Dealer not found.");

  const review = await prisma.$transaction(async (tx) => {
    const created = await tx.dealerReview.create({
      data: {
        dealerId: input.dealerId,
        buyerId: input.buyerId,
        inquiryId: input.inquiryId,
        rating,
        title,
        comment,
      },
    });
    const aggregate = await tx.dealerReview.aggregate({
      where: { dealerId: input.dealerId },
      _avg: { rating: true },
      _count: { rating: true },
    });
    await tx.dealer.update({
      where: { id: input.dealerId },
      data: {
        ratingAvg: Math.round((aggregate._avg.rating ?? 0) * 100) / 100,
        ratingCount: aggregate._count.rating,
      },
    });
    await notifyDealer(
      dealer.id,
      {
        type: "REVIEW_RECEIVED",
        title: `New ${rating}-star review from ${inquiry.buyer.name}`,
        body: comment.slice(0, 220),
        link: "/dealer",
      },
      tx,
    );
    return created;
  });

  return { reviewId: review.id };
}

export async function getDealerRfq(dealerId: string, inquiryId: string) {
  const recipient = await prisma.inquiryRecipient.findUnique({
    where: { inquiryId_dealerId: { inquiryId, dealerId } },
    include: {
      inquiry: {
        include: {
          buyer: {
            select: { id: true, name: true, email: true, company: true, phone: true, country: true },
          },
          items: { orderBy: { id: "asc" } },
          awardedQuote: { select: { id: true, dealerId: true, reference: true } },
        },
      },
    },
  });
  return recipient;
}

export async function getDealerRfqList(dealerId: string) {
  const recipients = await prisma.inquiryRecipient.findMany({
    where: { dealerId },
    orderBy: [{ notifiedAt: "desc" }],
    include: {
      inquiry: {
        include: {
          buyer: { select: { name: true, company: true, country: true } },
          items: { select: { id: true, productName: true, quantity: true, unit: true } },
          _count: { select: { quotes: true } },
        },
      },
    },
  });
  const quotes = await prisma.quote.findMany({
    where: { dealerId, inquiryId: { in: recipients.map((r) => r.inquiryId) } },
    select: { id: true, inquiryId: true, reference: true, totalAmount: true, currency: true, status: true, leadTimeDays: true },
  });
  const quoteByInquiry = new Map(quotes.map((quote) => [quote.inquiryId, quote]));
  return recipients.map((recipient) => ({
    ...recipient,
    quote: quoteByInquiry.get(recipient.inquiryId) ?? null,
  }));
}

export async function getCategoryLabelForInquiryItem(categorySlug: string): Promise<string> {
  return findCategory(categorySlug)?.name ?? categorySlug;
}
