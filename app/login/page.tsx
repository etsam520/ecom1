import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoginForm from "@/app/login/LoginForm";
import { getSessionUser } from "@/lib/auth";
import { ROLE_HOME, getSafeNextPath } from "@/lib/auth-config";
import { NOINDEX_FOLLOW_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your FirmExpo Ecom buyer, dealer or admin account.",
  robots: NOINDEX_FOLLOW_ROBOTS,
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const nextRaw = first(sp.next);
  const next = nextRaw && nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "";

  const user = await getSessionUser();
  if (user) redirect(getSafeNextPath(next, ROLE_HOME[user.role] ?? "/account"));

  const showDemo = process.env.SEED_DEMO_DATA === "true";
  const demoAccounts = showDemo
    ? [
        {
          label: "Buyer — Demo Buyer",
          email: process.env.DEMO_BUYER_EMAIL || "buyer@demo.firmexpo.com",
          password: process.env.DEMO_BUYER_PASSWORD || "Buyer@1234",
          note: "Send inquiries, compare quotes",
        },
        {
          label: "Dealer — Northbridge Industrial Supply",
          email: "sales@northbridge-industrial.example",
          password: process.env.DEMO_DEALER_PASSWORD || "Dealer@1234",
          note: "Prime dealer, receives RFQs",
        },
        {
          label: "Admin — FirmExpo Administrator",
          email: process.env.ADMIN_EMAIL || "admin@firmexpo.com",
          password: process.env.ADMIN_PASSWORD || "Admin@1234",
          note: "Manage dealers, products, sync",
        },
      ]
    : [];

  return (
    <div className="container-x py-10 sm:py-14">
      <LoginForm next={next} showDemo={showDemo} demoAccounts={demoAccounts} />
    </div>
  );
}
