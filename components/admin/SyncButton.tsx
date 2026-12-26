"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { runSyncAction } from "@/app/actions/admin";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";

export default function SyncButton() {
  const router = useRouter();
  const [state, formAction] = useActionState(runSyncAction, IDLE_ACTION_STATE);

  useEffect(() => {
    if (state.stamp) router.refresh();
  }, [state.stamp, router]);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      {state.message && (
        <div className={`alert ${state.ok ? "alert-success" : "alert-error"}`} role="status">
          {state.message}
        </div>
      )}
      {state.error && state.error !== state.message && (
        <div className="alert alert-error" role="alert">
          {state.error}
        </div>
      )}
      <div>
        <SubmitButton className="btn btn-primary" pendingText="Syncing dealers…">
          Run dealer sync now
        </SubmitButton>
      </div>
    </form>
  );
}
