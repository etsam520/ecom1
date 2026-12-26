"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { awardQuoteAction } from "@/app/actions/inquiry";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";

export default function AwardButton({
  inquiryId,
  quoteId,
  dealerName,
  amountLabel,
}: {
  inquiryId: string;
  quoteId: string;
  dealerName: string;
  amountLabel: string;
}) {
  const router = useRouter();
  const [state, formAction] = useActionState(awardQuoteAction, IDLE_ACTION_STATE);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  if (state.ok) {
    return <div className="alert alert-success">{state.message}</div>;
  }

  if (!confirming) {
    return (
      <div className="flex flex-col gap-2">
        <button type="button" className="btn btn-green w-full" onClick={() => setConfirming(true)}>
          Accept this quote — make the deal
        </button>
        {state.error && <div className="alert alert-error" role="alert">{state.error}</div>}
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-3 rounded-xl border border-[#bfe5cf] bg-[#f3fbf6] p-4"
    >
      <input type="hidden" name="quoteId" value={quoteId} />
      <input type="hidden" name="inquiryId" value={inquiryId} />
      <p className="text-[13px] leading-relaxed text-ink">
        Agree a deal with <strong>{dealerName}</strong> for <strong>{amountLabel}</strong>? The
        other dealers will be told they were not selected, and {dealerName} will receive your
        contact details to finalise the order. FirmExpo Ecom does not process payment.
      </p>
      {state.error && <div className="alert alert-error" role="alert">{state.error}</div>}
      <div className="flex flex-wrap gap-2">
        <SubmitButton className="btn btn-green" pendingText="Confirming deal…">
          Confirm — make the deal
        </SubmitButton>
        <button type="button" className="btn btn-outline" onClick={() => setConfirming(false)}>
          Keep comparing
        </button>
      </div>
    </form>
  );
}
