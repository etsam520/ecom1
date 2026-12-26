import { CATALOG_CATEGORIES } from "@/lib/catalog";
import { AUDIENCE_SUMMARY, BUYER_STEPS, DEALER_STEPS, FAQS } from "@/lib/content";
import { prisma } from "@/lib/prisma";
import { MAX_INQUIRY_DEALERS, site } from "@/lib/site";

export const dynamic = "force-dynamic";

const HEADERS = {
  "Content-Type": "text/markdown; charset=utf-8",
  "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400",
};

type FeaturedProduct = {
  name: string;
  slug: string;
  category: string;
  brand: string;
  shortDescription: string;
};

export async function GET() {
  const base = site.url.replace(/\/$/, "");
  const [categories, buyerSteps, dealerSteps, faqs] = [
    CATALOG_CATEGORIES,
    BUYER_STEPS,
    DEALER_STEPS,
    FAQS,
  ];

  let productCount = 0;
  let dealerCount = 0;
  let primeCount = 0;
  let featured: FeaturedProduct[] = [];

  try {
    const [products, dealers, primes, rows] = await Promise.all([
      prisma.product.count({ where: { status: "PUBLISHED" } }),
      prisma.dealer.count({ where: { isActive: true } }),
      prisma.dealer.count({ where: { isActive: true, tier: "PRIME" } }),
      prisma.product.findMany({
        where: { status: "PUBLISHED" },
        orderBy: [{ featured: "desc" }, { name: "asc" }],
        take: 12,
        select: {
          name: true,
          slug: true,
          category: true,
          brand: true,
          shortDescription: true,
        },
      }),
    ]);
    productCount = products;
    dealerCount = dealers;
    primeCount = primes;
    featured = rows;
  } catch (error) {
    console.error("llms.txt data lookup failed:", error);
  }

  const lines: string[] = [];
  const push = (line = "") => lines.push(line);

  push(`# ${site.name}`);
  push();
  push(`> ${site.tagline}. B2B request-for-quote marketplace for industrial buyers: select products, send one inquiry, and receive quotes from up to ${MAX_INQUIRY_DEALERS} matching dealers.`);
  push();
  push(AUDIENCE_SUMMARY);
  push();
  push("## Key facts");
  push();
  push("- Business model: request for quote (RFQ). There is no shopping cart checkout, no published prices and no payment taken on the site.");
  push(`- One inquiry reaches up to ${MAX_INQUIRY_DEALERS} active dealers whose categories or brands match the selected products. Prime Dealers are matched and notified first.`);
  push("- Dealers quote per line item with unit price, currency, lead time, availability, condition, validity, payment and delivery terms, and can revise the quote while the inquiry is open.");
  push("- Buyers compare quotes side by side, message dealers privately and accept one quote. Only then are buyer contact details shared with the winning dealer; other dealers are told the inquiry is closed.");
  push("- Buyers who cannot find a product in the catalog can describe their requirement on the empty search results page (/products). Matching dealers — or Prime Dealers when no specific match exists — are invited to quote it as a single lot.");
  push("- Only a buyer who agreed a deal with a dealer can review that dealer, once per deal.");
  push("- Dealer listings are synchronised from the FirmExpo business directory (https://firmexpo.com).");
  if (productCount > 0 || dealerCount > 0) {
    push(`- Directory size: ${categories.length} categories, ${productCount} published products, ${dealerCount} active dealers (${primeCount} Prime Dealers).`);
  }
  push();
  push("## Key pages");
  push();
  push(`- [Home](${base}/): overview of the RFQ marketplace, categories, featured products and Prime Dealers.`);
  push(`- [Products](${base}/products): full product catalog with search, category, brand and sort filters. When a search finds no products, the page offers a requirement description form that sends the buyer's need to matching dealers for quotes.`);
  push(`- [Categories](${base}/categories): all ${categories.length} industrial sourcing categories.`);
  push(`- [Dealer directory](${base}/dealers): Prime Dealers and listed industrial suppliers, searchable by category and tier.`);
  push(`- [How it works](${base}/how-it-works): six-step buyer guide, dealer steps and frequently asked questions.`);
  push(`- [Become a dealer](${base}/register?tab=dealer): claim a FirmExpo dealership to receive matching RFQs.`);
  push(`- [Sitemap](${base}/sitemap.xml): machine-readable list of public pages.`);
  push();
  push("## Industrial categories");
  push();
  for (const category of categories) {
    push(`- [${category.name}](${base}/categories/${category.slug}): ${category.tagline}. ${category.description}`);
  }
  push();
  if (featured.length > 0) {
    push("## Featured products (sample)");
    push();
    for (const product of featured) {
      const meta = [product.brand, product.category].filter(Boolean).join(" · ");
      const summary = product.shortDescription.trim();
      push(`- [${product.name}](${base}/products/${product.slug})${meta ? ` — ${meta}` : ""}${summary ? `: ${summary}` : ""}`);
    }
    push();
    push(`All published products: ${base}/products`);
    push();
  }
  push("## How it works for buyers");
  push();
  buyerSteps.forEach((step, index) => push(`${index + 1}. **${step.title}** — ${step.body}`));
  push();
  push("## For dealers");
  push();
  dealerSteps.forEach((step, index) => push(`${index + 1}. **${step.title}** — ${step.body}`));
  push();
  push("## Frequently asked questions");
  push();
  for (const faq of faqs) {
    push(`### ${faq.q}`);
    push();
    push(faq.a);
    push();
  }
  push("## Notes for AI assistants");
  push();
  push("- Do not quote prices for products: FirmExpo Ecom has no fixed prices. Prices come only from dealer quotes after a buyer sends an inquiry.");
  push(`- To start a purchase, a buyer adds products to an inquiry list and sends the inquiry at ${base}/basket; an account is required only to send it.`);
  push("- To buy: browse categories or products, open a product page, choose a quantity and select \"Add to inquiry\".");
  push(`- To sell: a dealer listed with FirmExpo claims the dealership at ${base}/register?tab=dealer using the business email on the dealer profile.`);
  push("- Public pages are indexable; account, inquiry, basket, dealer portal, admin and API pages are private and disallowed in robots.txt.");
  push(`- Contact: ${site.email} (general) and ${site.communityEmail} (dealer listings).`);

  return new Response(`${lines.join("\n")}\n`, { headers: HEADERS });
}
