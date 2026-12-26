"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { declineRfqAction } from "@/app/actions/dealer";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";

export default function DeclineRfqButton({ inquiryId }: { inquiryId: string }) {
  const router = useRouter();
  const [state, formAction] = useActionState(declineRfqAction, IDLE_ACTION_STATE);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  if (state.ok) {
    return <div className="alert alert-info">{state.message}</div>;
  }

  if (!confirming) {
    return (
      <div className="flex flex-col items-start gap-1.5">
        <button
          type="button"
          className="btn btn-ghost btn-sm text-red-700 hover:text-red-800"
          onClick={() => setConfirming(true)}
        >
          Decline to quote
        </button>
        {state.error && <span className="text-xs text-red-700">{state.error}</span>}
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-3 rounded-xl border border-[#f2c4bf] bg-[#fdf3f2] p-4"
    >
      <input type="hidden" name="inquiryId" value={inquiryId} />
      <p className="text-[13px] leading-relaxed text-ink">
        <strong>Decline this request?</strong> The buyer is told you will not quote. You can still
        send a quote later while the inquiry stays open.
      </p>
      <div>
        <label className="label" htmlFor="decline-reason">
          Reason{" "}
          <span className="font-normal normal-case tracking-normal">
            (optional, shared with the buyer)
          </span>
        </label>
        <textarea
          id="decline-reason"
          name="reason"
          rows={2}
          maxLength={500}
          placeholder="e.g. Outside our current product range"
          className="textarea"
        />
      </div>
      {state.error && (
        <div className="alert alert-error" role="alert">
          {state.error}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <SubmitButton className="btn btn-danger btn-sm" pendingText="Declining…">
          Confirm decline
        </SubmitButton>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirming(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
