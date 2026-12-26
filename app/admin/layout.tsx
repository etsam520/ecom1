import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import AdminNav from "@/components/admin/AdminNav";
import StatusPill from "@/components/StatusPill";
import { requireRole } from "@/lib/auth";
import { NOINDEX_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  robots: NOINDEX_ROBOTS,
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireRole("ADMIN", "/admin");

  return (
    <div className="min-h-[60vh] bg-mist/40">
      <div className="border-b border-rule bg-white">
        <div className="container-x py-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="kicker">Admin console</span>
                <StatusPill status="ADMIN" />
              </div>
              <p className="mt-1 text-xl font-semibold leading-tight text-ink">
                FirmExpo Ecom administration
              </p>
            </div>
            <div className="flex flex-col items-start gap-3 sm:items-end">
              <AdminNav />
              <Link href="/" className="text-xs font-semibold text-ink-soft hover:text-ink">
                View buyer site →
              </Link>
            </div>
          </div>
        </div>
      </div>
      <div className="container-x py-8">{children}</div>
    </div>
  );
}
