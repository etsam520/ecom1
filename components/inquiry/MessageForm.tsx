"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef } from "react";
import { sendMessageAction } from "@/app/actions/inquiry";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";

export default function MessageForm({
  inquiryId,
  dealerId,
  surface,
  placeholder = "Write a message…",
  hint,
}: {
  inquiryId: string;
  dealerId: string;
  surface: "buyer" | "dealer";
  placeholder?: string;
  hint?: string;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(sendMessageAction, IDLE_ACTION_STATE);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2.5">
      <input type="hidden" name="inquiryId" value={inquiryId} />
      <input type="hidden" name="dealerId" value={dealerId} />
      <input type="hidden" name="surface" value={surface} />
      {state.error && (
        <div className="alert alert-error" role="alert">
          {state.error}
        </div>
      )}
      <label className="sr-only" htmlFor={`message-body-${dealerId}`}>
        Message
      </label>
      <textarea
        id={`message-body-${dealerId}`}
        name="body"
        rows={3}
        required
        maxLength={2000}
        placeholder={placeholder}
        className="textarea"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-ink-soft">
          {hint ?? "The other party is notified in-app and by email."}
        </span>
        <SubmitButton className="btn btn-dark btn-sm" pendingText="Sending…">
          Send message
        </SubmitButton>
      </div>
    </form>
  );
}
