import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { matchDealersForInquiry, matchDealersForRequirement } from "../lib/matching";
import {
  awardQuote,
  cancelInquiry,
  createInquiry,
  createRequirementInquiry,
  declineRfq,
  getInquiryForViewer,
  sendThreadMessage,
  submitDealerReview,
  submitQuote,
} from "../lib/inquiries";

const prisma = new PrismaClient();

let failures = 0;
function check(condition: unknown, label: string, detail = "") {
  if (condition) {
    console.log(`  ✓ ${label}${detail ? ` — ${detail}` : ""}`);
  } else {
    failures += 1;
    console.error(`  ✗ FAIL: ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

async function main() {
  console.log("Verifying FirmExpo Ecom core flows...\n");

  const catalog = await prisma.product.findMany({ where: { status: "PUBLISHED" } });
  const cncProduct = catalog.find((p) => p.slug === "fanuc-ac-servo-motor-a06b-6114-h209");
  const steelProduct = catalog.find((p) => p.slug === "hot-rolled-steel-plate-s355j2-12mm");
  const forkliftProduct = catalog.find((p) => p.slug === "3-5-tonne-electric-forklift-lithium-ion");
  const plcProduct = catalog.find((p) => p.slug === "simatic-modular-plc-cpu-2mb");
  if (!cncProduct || !steelProduct || !forkliftProduct || !plcProduct) {
    throw new Error("Seed catalog is missing expected products. Run npm run db:seed first.");
  }

  console.log("1) Dealer matching");
  const cncMatches = await matchDealersForInquiry([
    { name: cncProduct.name, category: cncProduct.category, categorySlug: cncProduct.categorySlug, brand: cncProduct.brand, tags: cncProduct.tags as string[] },
  ]);
  check(cncMatches.length >= 3 && cncMatches.length <= 20, "CNC match count within 3..20", `matched ${cncMatches.length}`);
  check(cncMatches.some((m) => m.dealer.source === "FIRMEXPO" && m.dealer.sourceId), "Synced firm-expo dealer matched CNC product");
  check(cncMatches[0].dealer.tier === "PRIME", "Prime dealers rank first", cncMatches[0].dealer.name);
  const firstStandardIndex = cncMatches.findIndex((m) => m.dealer.tier !== "PRIME");
  const lastPrimeIndex = cncMatches.map((m) => m.dealer.tier === "PRIME").lastIndexOf(true);
  check(firstStandardIndex === -1 || lastPrimeIndex < firstStandardIndex, "All prime matches precede standard matches");

  const mixed = await matchDealersForInquiry([
    { name: cncProduct.name, category: cncProduct.category, categorySlug: cncProduct.categorySlug, brand: cncProduct.brand, tags: cncProduct.tags as string[] },
    { name: steelProduct.name, category: steelProduct.category, categorySlug: steelProduct.categorySlug, brand: steelProduct.brand, tags: steelProduct.tags as string[] },
    { name: forkliftProduct.name, category: forkliftProduct.category, categorySlug: forkliftProduct.categorySlug, brand: forkliftProduct.brand, tags: forkliftProduct.tags as string[] },
    { name: plcProduct.name, category: plcProduct.category, categorySlug: plcProduct.categorySlug, brand: plcProduct.brand, tags: plcProduct.tags as string[] },
  ]);
  check(mixed.length <= 20 && mixed.length >= 10, "Mixed-category match capped at 20", `matched ${mixed.length}`);

  console.log("\n2) Buyer inquiry → dealer fan-out");
  const verifyEmail = "verify-buyer@firmexpo.example";
  await prisma.user.deleteMany({ where: { email: verifyEmail } });
  const buyer = await prisma.user.create({
    data: {
      email: verifyEmail,
      name: "Verify Buyer",
      passwordHash: await bcrypt.hash("Verify@1234", 10),
      role: "BUYER",
      company: "Verification Engineering",
      country: "India",
    },
  });

  const created = await createInquiry({
    buyerId: buyer.id,
    items: [
      { productId: cncProduct.id, quantity: 2, notes: "Need axis X drive, machine serial on request" },
      { productId: steelProduct.id, quantity: 40 },
      { productId: forkliftProduct.id, quantity: 1 },
    ],
    destinationCountry: "United Arab Emirates",
    destinationCity: "Dubai",
    requiredBy: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    budget: "USD 150,000",
    notes: "Delivery to Jebel Ali, please quote freight and lead time.",
  });
  check(created.notifiedDealers >= 5 && created.notifiedDealers <= 20, "Inquiry created and <= 20 dealers notified", `${created.reference} → ${created.notifiedDealers} dealers`);

  const inquiry = await prisma.inquiry.findUniqueOrThrow({
    where: { id: created.id },
    include: {
      items: true,
      recipients: { include: { dealer: true }, orderBy: { matchScore: "desc" } },
      buyer: true,
    },
  });
  check(inquiry.recipients.length === created.notifiedDealers, "Recipient rows match notified count");
  check(inquiry.status === "OPEN", "Inquiry status OPEN");
  const dealerEmails = await prisma.emailLog.count({ where: { kind: "INQUIRY_ASSIGNED", body: { contains: created.reference } } });
  check(dealerEmails === created.notifiedDealers, "One notification email logged per dealer", `${dealerEmails}`);
  const linkedRecipient = inquiry.recipients.find((r) => r.dealer.email === "sales@northbridge-industrial.example");
  const dealerNotifications = linkedRecipient
    ? await prisma.notification.count({ where: { dealerId: linkedRecipient.dealerId, type: "INQUIRY_ASSIGNED", link: `/dealer/rfqs/${created.id}` } })
    : 0;
  check(linkedRecipient && dealerNotifications >= 1, "In-app notification created for dealer with account");
  if (!linkedRecipient) throw new Error("Northbridge demo dealer was not matched to the CNC inquiry");

  console.log("\n3) Dealer quotes (review & offer)");
  const dealerA = linkedRecipient;
  const dealerB = inquiry.recipients.find((r) => r.dealerId !== dealerA.dealerId && r.dealer.email);
  if (!dealerB) throw new Error("Expected a second matched dealer");
  const quoteItemsA = inquiry.items.map((item, index) => ({
    inquiryItemId: item.id,
    unitPrice: 1000 * (index + 1) + 250,
    availability: "In stock",
    condition: "NEW",
    remark: index === 0 ? "Refurbished option also available at lower price." : "",
  }));
  const quoteA = await submitQuote(dealerA.dealerId, inquiry.id, {
    currency: "USD",
    leadTimeDays: 21,
    validUntil: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    paymentTerms: "30% advance, 70% before dispatch",
    deliveryTerms: "CIF",
    warrantyMonths: 12,
    message: "We can supply all items with consolidation at Jebel Ali.",
    items: quoteItemsA,
  });
  check(quoteA.totalAmount === quoteItemsA.reduce((s, item, i) => s + item.unitPrice * inquiry.items[i].quantity, 0), "Quote total computed from unit price × quantity", `USD ${quoteA.totalAmount.toLocaleString()}`);

  const revised = await submitQuote(dealerA.dealerId, inquiry.id, {
    currency: "USD",
    leadTimeDays: 18,
    validUntil: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
    paymentTerms: "30% advance, 70% before dispatch",
    deliveryTerms: "CIF",
    warrantyMonths: 12,
    message: "Revised: improved lead time to 18 days.",
    items: quoteItemsA.map((item, index) => ({ ...item, unitPrice: item.unitPrice - (index === 0 ? 50 : 0) })),
  });
  check(revised.isRevision && revised.totalAmount < quoteA.totalAmount, "Dealer can revise quote while inquiry open", `new total USD ${revised.totalAmount.toLocaleString()}`);

  const quoteItemsB = inquiry.items.map((item, index) => ({
    inquiryItemId: item.id,
    unitPrice: 1100 * (index + 1) + 300,
    availability: "Made to order",
    condition: "NEW",
    remark: "",
  }));
  const quoteB = await submitQuote(dealerB.dealerId, inquiry.id, {
    currency: "USD",
    leadTimeDays: 30,
    paymentTerms: "Net 30 after delivery",
    deliveryTerms: "DDP",
    message: "Full DDP offer to Dubai.",
    items: quoteItemsB,
  });
  check(quoteB.totalAmount > 0, "Second dealer can submit a competing quote");

  const quoteNotifs = await prisma.notification.count({
    where: { userId: buyer.id, link: `/inquiries/${inquiry.id}`, type: { in: ["QUOTE_RECEIVED", "QUOTE_REVISED"] } },
  });
  check(quoteNotifs >= 3, "Buyer notified of new and revised quotes", `${quoteNotifs} notifications`);

  let invalidQuoteRejected = false;
  try {
    await submitQuote(dealerA.dealerId, inquiry.id, {
      currency: "USD",
      leadTimeDays: 10,
      paymentTerms: "",
      deliveryTerms: "",
      message: "",
      items: quoteItemsA.map((item) => ({ ...item, unitPrice: 0 })),
    });
  } catch {
    invalidQuoteRejected = true;
  }
  check(invalidQuoteRejected, "Zero-price quote is rejected");

  console.log("\n4) Messaging thread");
  const buyerMsg = await sendThreadMessage({
    viewer: { id: buyer.id, role: "BUYER" },
    inquiryId: inquiry.id,
    dealerId: dealerA.dealerId,
    body: "Can you confirm warranty terms for the refurbished option?",
  });
  const dealerUserForA = await prisma.user.findUnique({ where: { dealerId: dealerA.dealerId } });
  if (!dealerUserForA) throw new Error("Demo dealer login for Northbridge is missing. Run npm run db:seed.");
  const dealerMsg = await sendThreadMessage({
    viewer: { id: dealerUserForA.id, role: "DEALER", dealerId: dealerA.dealerId },
    inquiryId: inquiry.id,
    dealerId: dealerA.dealerId,
    body: "Yes — 12 months on the refurbished drive and 24 months on new items.",
  });
  check(buyerMsg.senderRole === "BUYER" && dealerMsg.senderRole === "DEALER", "Buyer and dealer exchange messages on thread");

  console.log("\n5) Buyer compares quotes and makes a deal");
  let wrongBuyerBlocked = false;
  try {
    await awardQuote("someone-else", quoteA.quoteId);
  } catch {
    wrongBuyerBlocked = true;
  }
  check(wrongBuyerBlocked, "Non-owner cannot accept a quote");
  await awardQuote(buyer.id, quoteA.quoteId);
  const awarded = await prisma.inquiry.findUniqueOrThrow({
    where: { id: inquiry.id },
    include: { quotes: true, recipients: true, awardedQuote: true },
  });
  check(awarded.status === "AWARDED" && awarded.awardedQuoteId === quoteA.quoteId, "Inquiry AWARDED with awarded quote");
  check(awarded.quotes.find((q) => q.id === quoteA.quoteId)?.status === "ACCEPTED", "Accepted quote marked ACCEPTED");
  check(awarded.quotes.find((q) => q.id === quoteB.quoteId)?.status === "REJECTED", "Competing quote marked REJECTED");
  check(
    awarded.recipients.find((r) => r.dealerId === dealerA.dealerId)?.status === "AWARDED" &&
      awarded.recipients.find((r) => r.dealerId === dealerB.dealerId)?.status === "NOT_SELECTED",
    "Recipient statuses updated",
  );
  const lostNotif = await prisma.notification.count({ where: { dealerId: dealerB.dealerId, type: "DEAL_LOST", link: `/dealer/rfqs/${inquiry.id}` } });
  check(lostNotif >= 1, "Losing quoted dealer notified");
  const wonNotif = await prisma.notification.count({ where: { dealerId: dealerA.dealerId, type: "DEAL_AWARDED", link: `/dealer/rfqs/${inquiry.id}` } });
  check(wonNotif >= 1, "Winning dealer notified");

  let postAwardQuoteBlocked = false;
  try {
    await submitQuote(dealerA.dealerId, inquiry.id, {
      currency: "USD",
      leadTimeDays: 5,
      paymentTerms: "",
      deliveryTerms: "",
      message: "",
      items: quoteItemsA,
    });
  } catch {
    postAwardQuoteBlocked = true;
  }
  check(postAwardQuoteBlocked, "Quotes are locked after the deal is awarded");

  let secondAwardBlocked = false;
  try {
    await awardQuote(buyer.id, quoteB.quoteId);
  } catch {
    secondAwardBlocked = true;
  }
  check(secondAwardBlocked, "Awarding a second quote on a closed inquiry is blocked");

  console.log("\n6) Dealer review after the deal");
  const before = await prisma.dealer.findUniqueOrThrow({ where: { id: dealerA.dealerId } });
  await submitDealerReview({
    buyerId: buyer.id,
    inquiryId: inquiry.id,
    dealerId: dealerA.dealerId,
    rating: 5,
    title: "Great response on a multi-category inquiry",
    comment: "Quoted all three lines within a day and revised quickly when we asked for a faster lead time.",
  });
  const after = await prisma.dealer.findUniqueOrThrow({ where: { id: dealerA.dealerId } });
  check(after.ratingCount === before.ratingCount + 1, "Review increments dealer rating count");
  check(after.ratingAvg > 0 && after.ratingAvg <= 5, "Dealer rating average recomputed", `${after.ratingAvg} from ${after.ratingCount} reviews`);

  let duplicateReviewBlocked = false;
  try {
    await submitDealerReview({ buyerId: buyer.id, inquiryId: inquiry.id, dealerId: dealerA.dealerId, rating: 4, comment: "Trying to review twice." });
  } catch {
    duplicateReviewBlocked = true;
  }
  check(duplicateReviewBlocked, "Duplicate review for same deal blocked");

  console.log("\n7) Decline and cancel flows");
  const smallInquiry = await createInquiry({
    buyerId: buyer.id,
    items: [{ productId: plcProduct.id, quantity: 4 }],
    destinationCountry: "Kenya",
    destinationCity: "Nairobi",
  });
  const smallRecipients = await prisma.inquiryRecipient.findMany({ where: { inquiryId: smallInquiry.id }, orderBy: { matchScore: "desc" } });
  await declineRfq(smallRecipients[0].dealerId, smallInquiry.id, "Out of stock for this model.");
  const declined = await prisma.inquiryRecipient.findUniqueOrThrow({
    where: { inquiryId_dealerId: { inquiryId: smallInquiry.id, dealerId: smallRecipients[0].dealerId } },
  });
  check(declined.status === "DECLINED", "Dealer can decline an RFQ");

  await cancelInquiry(buyer.id, smallInquiry.id);
  const cancelled = await prisma.inquiry.findUniqueOrThrow({ where: { id: smallInquiry.id } });
  check(cancelled.status === "CANCELLED" && Boolean(cancelled.closedAt), "Buyer can cancel an open inquiry");

  console.log("\n8) Requirement inquiry (free text, no catalog product)");
  const requirementDescription = [
    "We need 2 FANUC AC servo motors A06B-6114-H209 (or equivalent) for a CNC machining centre,",
    "plus 4 spare encoder cables. Include warranty and lead time.",
  ].join("\n");
  const requirementMatches = await matchDealersForRequirement({
    description: requirementDescription,
    categorySlug: "cnc-spares",
    query: "fanuc servo motor",
  });
  check(
    requirementMatches.length >= 1 && requirementMatches.length <= 20,
    "Requirement matches 1..20 dealers",
    `matched ${requirementMatches.length}`,
  );
  const reqFirstStandard = requirementMatches.findIndex((m) => m.dealer.tier !== "PRIME");
  const reqLastPrime = requirementMatches.map((m) => m.dealer.tier === "PRIME").lastIndexOf(true);
  check(
    reqFirstStandard === -1 || reqLastPrime < reqFirstStandard,
    "Prime requirement matches precede standard matches",
  );
  check(
    requirementMatches.some((m) => m.dealer.email === "sales@northbridge-industrial.example"),
    "CNC requirement matches the demo CNC dealer",
  );

  const vagueMatches = await matchDealersForRequirement({ description: "zzqq unknown widget xyzzy" });
  const activeDealerCount = await prisma.dealer.count({ where: { isActive: true } });
  check(
    vagueMatches.length === Math.min(20, activeDealerCount) && vagueMatches.every((m) => m.score === 0),
    "Unmatched requirement falls back to active dealers",
    `${vagueMatches.length} dealers`,
  );
  check(vagueMatches.length === 0 || vagueMatches[0].dealer.tier === "PRIME", "Fallback list starts with a Prime Dealer");

  let shortRequirementBlocked = false;
  try {
    await createRequirementInquiry({
      buyerId: buyer.id,
      description: "too short",
      destinationCountry: "India",
      destinationCity: "Pune",
    });
  } catch {
    shortRequirementBlocked = true;
  }
  check(shortRequirementBlocked, "Requirement shorter than 10 characters is rejected");

  const requirement = await createRequirementInquiry({
    buyerId: buyer.id,
    description: requirementDescription,
    destinationCountry: "India",
    destinationCity: "Pune",
    requiredBy: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
    budget: "USD 8,000",
    categorySlug: "cnc-spares",
    query: "fanuc servo motor",
  });
  check(
    requirement.notifiedDealers >= 1 && requirement.notifiedDealers <= 20,
    "Requirement inquiry created and routed",
    `${requirement.reference} → ${requirement.notifiedDealers} dealers`,
  );
  const requirementRow = await prisma.inquiry.findUniqueOrThrow({
    where: { id: requirement.id },
    include: { items: true, recipients: true },
  });
  check(
    requirementRow.title.includes("FANUC AC servo motors") && requirementRow.notes === requirementDescription,
    "Requirement description stored as title and notes",
  );
  const requirementItem = requirementRow.items[0];
  check(
    requirementRow.items.length === 1 &&
      requirementItem.productId === null &&
      requirementItem.productSlug === "" &&
      requirementItem.productName.startsWith("Requirement: ") &&
      requirementItem.quantity === 1 &&
      requirementItem.unit === "lot" &&
      requirementItem.category === "CNC Spares",
    "Requirement stored as one custom lot line with no product link",
  );
  check(requirementItem.notes === requirementDescription, "Custom line carries the description as buyer notes");
  const requirementEmails = await prisma.emailLog.count({
    where: { kind: "INQUIRY_ASSIGNED", body: { contains: requirement.reference } },
  });
  check(requirementEmails === requirement.notifiedDealers, "One requirement email logged per notified dealer");

  const requirementQuote = await submitQuote(requirementRow.recipients[0].dealerId, requirement.id, {
    currency: "USD",
    leadTimeDays: 10,
    paymentTerms: "100% before dispatch",
    deliveryTerms: "DAP",
    message: "We can supply an equivalent servo motor set.",
    items: [
      {
        inquiryItemId: requirementItem.id,
        unitPrice: 6400,
        availability: "In stock",
        condition: "NEW",
        remark: "Price for the complete lot",
      },
    ],
  });
  check(
    requirementQuote.totalAmount === 6400,
    "Dealer can quote the requirement as one lot",
    `USD ${requirementQuote.totalAmount.toLocaleString()}`,
  );
  await awardQuote(buyer.id, requirementQuote.quoteId);
  const awardedRequirement = await prisma.inquiry.findUniqueOrThrow({ where: { id: requirement.id } });
  check(awardedRequirement.status === "AWARDED", "Buyer can accept a requirement quote");

  console.log("\n9) Access control");
  const stranger = await getInquiryForViewer(inquiry.id, { id: "someone-else", role: "BUYER" });
  check(stranger === null, "Buyer cannot view another buyer's inquiry");
  const adminView = await getInquiryForViewer(inquiry.id, { id: "admin", role: "ADMIN" });
  check(adminView !== null, "Admin can view any inquiry");
  const buyerView = await getInquiryForViewer(inquiry.id, { id: buyer.id, role: "BUYER" });
  check(buyerView?.quotes.length === 2, "Buyer view includes all received quotes");

  let unauthorizedCancel = false;
  try {
    await cancelInquiry("someone-else", inquiry.id);
  } catch {
    unauthorizedCancel = true;
  }
  check(unauthorizedCancel, "Other users cannot cancel an inquiry");

  console.log("\n10) Source sync sanity");
  const synced = await prisma.dealer.findMany({ where: { source: "FIRMEXPO" } });
  check(synced.length >= 1, "Synced firm-expo dealers present", `${synced.map((d) => `${d.name} (${d.tier})`).join(", ")}`);
  const sourceDealer = synced[0];
  if (sourceDealer) {
    check(Boolean(sourceDealer.sourceId && sourceDealer.lastSyncedAt), "Synced dealer has sourceId and lastSyncedAt");
    check(typeof sourceDealer.brands === "object" && Array.isArray(sourceDealer.brands), "JSON fields synced as arrays");
  }

  console.log("\nCleaning up verification data...");
  await prisma.dealerReview.deleteMany({ where: { buyerId: buyer.id } });
  await prisma.inquiry.deleteMany({ where: { buyerId: buyer.id } });
  await prisma.notification.deleteMany({ where: { link: { contains: "verify" } } });
  await prisma.notification.deleteMany({ where: { userId: buyer.id } });
  await prisma.user.delete({ where: { id: buyer.id } });
  for (const dealerId of [dealerA.dealerId, dealerB.dealerId]) {
    const aggregate = await prisma.dealerReview.aggregate({ where: { dealerId }, _avg: { rating: true }, _count: { rating: true } });
    await prisma.dealer.update({
      where: { id: dealerId },
      data: { ratingAvg: Math.round((aggregate._avg.rating ?? 0) * 100) / 100, ratingCount: aggregate._count.rating },
    });
  }
  for (const createdInquiryId of [inquiry.id, smallInquiry.id, requirement.id]) {
    await prisma.notification.deleteMany({ where: { link: { contains: createdInquiryId } } });
  }

  console.log(failures === 0 ? "\nAll verification checks passed." : `\n${failures} check(s) FAILED.`);
  process.exitCode = failures === 0 ? 0 : 1;
}

main()
  .catch((error) => {
    console.error("\nVerification crashed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
