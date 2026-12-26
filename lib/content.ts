import { MAX_INQUIRY_DEALERS, site } from "@/lib/site";

export type ContentStep = {
  title: string;
  body: string;
};

export type ContentFaq = {
  q: string;
  a: string;
};

export const BUYER_STEPS: ContentStep[] = [
  {
    title: "Build your inquiry list",
    body: "Browse the 12 industrial categories and add every product you need, with the quantity you want quoted. Your list is kept on your device until you send it. If a search comes up empty, describe your requirement on the results page and matching dealers can still quote it.",
  },
  {
    title: "Describe delivery & requirements",
    body: "Tell us the destination country and city, optional required-by date, budget and any technical notes. This helps dealers quote accurately the first time.",
  },
  {
    title: "We notify matching dealers",
    body: `Our matching engine selects up to ${MAX_INQUIRY_DEALERS} active dealers whose product lines match your items. Prime Dealers are notified first. Inactive or non-matching dealers are never contacted.`,
  },
  {
    title: "Dealers review and quote",
    body: "Each dealer can submit a quote with unit prices for every line, currency, lead time, availability, condition, validity, payment and delivery terms. They can revise a quote while your inquiry is open.",
  },
  {
    title: "Compare quotes side by side",
    body: "Your inquiry page shows every quote with totals, lead times, terms and per-item pricing. Message any dealer privately to negotiate or ask technical questions.",
  },
  {
    title: "Make the deal with one dealer",
    body: "Accept the quote that suits you. The dealer receives your contact details and you receive theirs; all other dealers are told the inquiry is closed. You finalise payment and shipping directly with the dealer.",
  },
];

export const DEALER_STEPS: ContentStep[] = [
  {
    title: "Claim your dealership",
    body: "Register with the business email on your FirmExpo dealership profile. Your listing is linked to your account instantly.",
  },
  {
    title: "Receive matching RFQs",
    body: "When a buyer selects products in your categories, you receive the RFQ with full line items, quantities and delivery details — by notification and email log.",
  },
  {
    title: "Submit your quote",
    body: "Price each line, set currency, lead time, availability, warranty, payment and delivery terms. You can update your quote while the inquiry is open.",
  },
  {
    title: "Win the deal and earn reviews",
    body: "If the buyer accepts your quote you receive their contact details to finalise the order. After the deal, the buyer can review you, and reviews appear on your public dealer profile.",
  },
];

export const FAQS: ContentFaq[] = [
  {
    q: "Why is there no Buy button or shopping cart checkout?",
    a: "Heavy materials and industrial equipment are not fixed-price retail items — price depends on quantity, specification, delivery location and lead time. So FirmExpo Ecom works like a request-for-quote marketplace: you select products, dealers quote you, and you choose the offer. No payment is ever taken on this site.",
  },
  {
    q: "What if the product I need is not listed?",
    a: "When a product search returns no results, describe your requirement in the form on that page — quantity, specifications, brand preferences and delivery details. We match it to active dealers who supply the relevant categories or brands, or to Prime Dealers when nothing more specific matches. Dealers quote the requirement as a single lot, and you can message them to clarify the specification just like any other inquiry.",
  },
  {
    q: "What is a Prime Dealer?",
    a: "Prime Dealers are a tier above standard dealership listings. They are established suppliers with complete profiles (logo, description, contact email, categories and brands). They are matched and notified before standard dealers for every relevant inquiry, and they display a Prime badge in the directory.",
  },
  {
    q: "How many dealers receive my inquiry?",
    a: `Up to ${MAX_INQUIRY_DEALERS} active dealers whose categories or brands match your selected products. We rank them by match strength, then Prime status, then buyer rating. Your inquiry page shows which dealers were notified and whether they viewed, quoted or declined.`,
  },
  {
    q: "When do dealers see my contact details?",
    a: "Dealers see your name, company and delivery destination while quoting. Your email and phone are only revealed to the dealer whose quote you accept. You can message any invited dealer privately through the inquiry page before deciding.",
  },
  {
    q: "Where do the dealers come from?",
    a: "Dealer listings are synchronised from the FirmExpo business directory (firmexpo.com) and combined with onboarding data. The sync runs regularly and can be triggered by administrators at any time.",
  },
  {
    q: "How do reviews work?",
    a: "Only a buyer who has agreed a deal with a dealer on FirmExpo Ecom can review that dealer, once per deal. Ratings and reviews appear on the dealer's public profile and contribute to their average rating.",
  },
];

export const AUDIENCE_SUMMARY = `${site.name} (${site.url}) is a B2B request-for-quote marketplace for industrial buyers, operated under the ${site.parentName} business directory (${site.parentUrl}). Buyers select industrial products, send one inquiry, and up to ${MAX_INQUIRY_DEALERS} matching dealers — Prime Dealers first — reply with quotes. There is no online checkout and no fixed price: every price comes from a dealer's quote for the buyer's quantity and delivery destination.`;
