"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { cancelInquiryAction } from "@/app/actions/inquiry";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";

export default function CancelInquiryButton({ inquiryId }: { inquiryId: string }) {
  const router = useRouter();
  const [state, formAction] = useActionState(cancelInquiryAction, IDLE_ACTION_STATE);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  if (state.ok) {
    return <span className="text-xs font-semibold text-ink-soft">{state.message}</span>;
  }

  if (!confirming) {
    return (
      <div className="flex flex-col items-end gap-1.5">
        <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirming(true)}>
          Cancel inquiry
        </button>
        {state.error && <span className="text-xs text-red-700">{state.error}</span>}
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col items-end gap-2 rounded-xl border border-[#f2c4bf] bg-[#fdf3f2] p-3">
      <input type="hidden" name="inquiryId" value={inquiryId} />
      <p className="max-w-xs text-right text-xs leading-relaxed text-ink">
        Cancel this inquiry? Dealers who already quoted will be told it was cancelled. This cannot
        be undone.
      </p>
      {state.error && <span className="text-xs text-red-700">{state.error}</span>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirming(false)}>
          Keep it open
        </button>
        <SubmitButton className="btn btn-danger btn-sm" pendingText="Cancelling…">
          Yes, cancel inquiry
        </SubmitButton>
      </div>
    </form>
  );
}
