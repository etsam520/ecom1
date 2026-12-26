import type { Metadata } from "next";
import BasketCheckout from "@/app/basket/BasketCheckout";
import { getSessionUser } from "@/lib/auth";
import { COUNTRIES } from "@/lib/catalog";
import { NOINDEX_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Inquiry list",
  description:
    "Review the products in your FirmExpo Ecom inquiry list, then send one request to up to 20 matching dealers for quotes.",
  robots: NOINDEX_ROBOTS,
};

export default async function BasketPage() {
  const user = await getSessionUser();
  const defaultCountry =
    user && (COUNTRIES as readonly string[]).includes(user.country) ? user.country : "";

  return (
    <div className="container-x py-10 sm:py-12">
      <div className="max-w-3xl">
        <span className="kicker">Your inquiry list</span>
        <h1 className="display mt-3 text-[clamp(28px,3.4vw,42px)]">Send one request, get dealer quotes</h1>
        <p className="lead mt-3">
          There is no checkout here. Confirm the products and quantities you need, tell us where
          they should be delivered, and we will notify up to 20 matching dealers — Prime Dealers
          first — to send you quotes.
        </p>
      </div>

      <BasketCheckout
        user={
          user
            ? {
                name: user.name,
                role: user.role,
                company: user.company,
              }
            : null
        }
        countries={[...COUNTRIES]}
        defaultCountry={defaultCountry}
      />
    </div>
  );
}
