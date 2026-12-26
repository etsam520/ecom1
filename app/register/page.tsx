import type { Metadata } from "next";
import { redirect } from "next/navigation";
import RegisterForm from "@/app/register/RegisterForm";
import { getSessionUser } from "@/lib/auth";
import { ROLE_HOME, getSafeNextPath } from "@/lib/auth-config";
import { COUNTRIES } from "@/lib/catalog";
import { NOINDEX_FOLLOW_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Create an account",
  description:
    "Create a free FirmExpo Ecom buyer account to send inquiries to dealers, or claim your FirmExpo dealership to start receiving matching RFQs.",
  robots: NOINDEX_FOLLOW_ROBOTS,
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const nextRaw = first(sp.next);
  const next = nextRaw && nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "";
  const initialTab = first(sp.tab) === "dealer" || first(sp.role) === "dealer" ? "dealer" : "buyer";

  const user = await getSessionUser();
  if (user) redirect(getSafeNextPath(next, ROLE_HOME[user.role] ?? "/account"));

  return (
    <div className="container-x grid gap-8 py-10 sm:py-14 lg:grid-cols-[1fr_360px]">
      <div className="max-w-2xl">
        <RegisterForm initialTab={initialTab} next={next} countries={[...COUNTRIES]} />
      </div>
      <aside className="flex flex-col gap-5">
        <div className="card card-pad">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-deep">Buyer accounts</p>
          <h2 className="mt-1.5 text-lg font-semibold text-ink">Source with confidence</h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm text-ink-soft">
            <li>• One inquiry reaches up to 20 matching dealers</li>
            <li>• Compare quotes, lead times and terms side by side</li>
            <li>• Message dealers privately before you decide</li>
            <li>• Review the dealer you make a deal with</li>
          </ul>
        </div>
        <div className="card card-pad">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-deep">Dealer accounts</p>
          <h2 className="mt-1.5 text-lg font-semibold text-ink">Get RFQs that fit your lines</h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm text-ink-soft">
            <li>• Claim the listing already synced from FirmExpo</li>
            <li>• Receive matching quote requests with full line items</li>
            <li>• Submit and revise quotes while the inquiry is open</li>
            <li>• Win deals and build your public review score</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
