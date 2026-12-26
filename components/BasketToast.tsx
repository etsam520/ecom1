"use client";

import { useBasket } from "@/components/providers/BasketProvider";

export default function BasketToast() {
  const { notice, dismissNotice } = useBasket();
  if (!notice) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-[12px] font-bold text-white">
        ✓
      </span>
      <span className="flex-1">{notice}</span>
      <button
        type="button"
        onClick={dismissNotice}
        className="ml-1 rounded px-1 text-white/70 hover:text-white"
        aria-label="Dismiss notification"
      >
        ✕
      </button>
    </div>
  );
}
