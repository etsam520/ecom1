"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { setDealerActiveAction, setDealerTierAction } from "@/app/actions/admin";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";

export default function DealerAdminControls({
  dealerId,
  dealerName,
  tier,
  isActive,
}: {
  dealerId: string;
  dealerName: string;
  tier: string;
  isActive: boolean;
}) {
  const router = useRouter();
  const [tierState, tierFormAction] = useActionState(setDealerTierAction, IDLE_ACTION_STATE);
  const [activeState, activeFormAction] = useActionState(setDealerActiveAction, IDLE_ACTION_STATE);

  useEffect(() => {
    if (tierState.ok) router.refresh();
  }, [tierState, router]);
  useEffect(() => {
    if (activeState.ok) router.refresh();
  }, [activeState, router]);

  const nextTier = tier === "PRIME" ? "STANDARD" : "PRIME";
  const nextActive = !isActive;
  const error = tierState.error ?? activeState.error;

  return (
    <div className="flex flex-col items-stretch gap-1.5 sm:items-end">
      <div className="flex flex-wrap gap-1.5 sm:justify-end">
        <form action={tierFormAction}>
          <input type="hidden" name="dealerId" value={dealerId} />
          <input type="hidden" name="tier" value={nextTier} />
          <SubmitButton
            className={`btn btn-sm ${nextTier === "PRIME" ? "btn-dark" : "btn-outline"}`}
            pendingText="Saving…"
            title={`${nextTier === "PRIME" ? "Upgrade" : "Downgrade"} ${dealerName}`}
          >
            {nextTier === "PRIME" ? "Make Prime" : "Make Listed"}
          </SubmitButton>
        </form>
        <form action={activeFormAction}>
          <input type="hidden" name="dealerId" value={dealerId} />
          <input type="hidden" name="active" value={nextActive ? "true" : "false"} />
          <SubmitButton
            className={`btn btn-sm ${nextActive ? "btn-outline" : "btn-danger"}`}
            pendingText="Saving…"
            title={`${nextActive ? "Activate" : "Deactivate"} ${dealerName}`}
          >
            {nextActive ? "Activate" : "Deactivate"}
          </SubmitButton>
        </form>
      </div>
      {error && <p className="max-w-[240px] text-[11px] leading-snug text-red-700 sm:text-right">{error}</p>}
    </div>
  );
}
