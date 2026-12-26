"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { deleteProductAction } from "@/app/actions/admin";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";

export default function DeleteProductButton({
  productId,
  productName,
}: {
  productId: string;
  productName: string;
}) {
  const router = useRouter();
  const [state, formAction] = useActionState(deleteProductAction, IDLE_ACTION_STATE);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  if (state.ok) {
    return <span className="text-xs font-semibold text-ink-soft">Deleted</span>;
  }

  if (!confirming) {
    return (
      <button
        type="button"
        className="btn btn-ghost btn-sm text-red-700 hover:text-red-800"
        onClick={() => setConfirming(true)}
        title={`Delete ${productName}`}
      >
        Delete
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-2 rounded-xl border border-[#f2c4bf] bg-[#fdf3f2] p-3"
    >
      <input type="hidden" name="id" value={productId} />
      <p className="text-xs leading-relaxed text-ink">
        Delete <strong>{productName}</strong>? It will be removed from the catalogue. Existing
        inquiries keep their line description.
      </p>
      {state.error && (
        <p className="text-xs text-red-700" role="alert">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        <SubmitButton className="btn btn-danger btn-sm" pendingText="Deleting…">
          Confirm delete
        </SubmitButton>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirming(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
