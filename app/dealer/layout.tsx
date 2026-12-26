import type { Metadata } from "next";
import type { ReactNode } from "react";
import DealerAvatar from "@/components/DealerAvatar";
import DealerNav from "@/components/dealer/DealerNav";
import StatusPill from "@/components/StatusPill";
import { requireRole } from "@/lib/auth";
import { NOINDEX_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  robots: NOINDEX_ROBOTS,
};

export default async function DealerLayout({ children }: { children: ReactNode }) {
  const user = await requireRole("DEALER", "/dealer");
  const dealerName = user.dealer?.name ?? user.company ?? user.name;

  return (
    <div className="min-h-[60vh] bg-mist/40">
      <div className="border-b border-rule bg-white">
        <div className="container-x py-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <DealerAvatar dealer={{ name: dealerName }} className="h-12 w-12" textClassName="text-sm" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="kicker">Dealer portal</span>
                  {user.dealer && <StatusPill status={user.dealer.tier} />}
                </div>
                <p className="mt-1 text-xl font-semibold leading-tight text-ink">{dealerName}</p>
              </div>
            </div>
            <DealerNav />
          </div>
        </div>
      </div>
      <div className="container-x py-8">{children}</div>
    </div>
  );
}
