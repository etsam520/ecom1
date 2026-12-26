"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { submitReviewAction } from "@/app/actions/inquiry";
import SubmitButton from "@/components/SubmitButton";
import { IDLE_ACTION_STATE } from "@/lib/action-state";

const RATING_LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

function StarButton({
  index,
  active,
  onClick,
  onHover,
}: {
  index: number;
  active: boolean;
  onClick: () => void;
  onHover: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onHover}
      onFocus={onHover}
      aria-label={`${index + 1} star${index === 0 ? "" : "s"}`}
      aria-pressed={active}
      className={`rounded-md p-0.5 transition-transform hover:scale-110 ${active ? "text-brand" : "text-rule-strong"}`}
    >
      <svg width="26" height="26" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M10 1.6l2.55 5.17 5.7.83-4.12 4.02.97 5.68L10 14.62 4.9 17.3l.97-5.68L1.75 7.6l5.7-.83z" />
      </svg>
    </button>
  );
}

export default function ReviewForm({
  inquiryId,
  dealerId,
  dealerName,
}: {
  inquiryId: string;
  dealerId: string;
  dealerName: string;
}) {
  const router = useRouter();
  const [state, formAction] = useActionState(submitReviewAction, IDLE_ACTION_STATE);
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  if (state.ok) {
    return <div className="alert alert-success">{state.message}</div>;
  }

  const shown = hovered || rating;

  return (
    <form action={formAction} className="mt-4 flex flex-col gap-3 rounded-xl border border-rule bg-paper p-4">
      <input type="hidden" name="inquiryId" value={inquiryId} />
      <input type="hidden" name="dealerId" value={dealerId} />
      <input type="hidden" name="rating" value={rating} />
      <div>
        <p className="label">Your rating for {dealerName} *</p>
        <div className="flex items-center gap-1" onMouseLeave={() => setHovered(0)}>
          {[0, 1, 2, 3, 4].map((index) => (
            <StarButton
              key={index}
              index={index}
              active={index < shown}
              onClick={() => setRating(index + 1)}
              onHover={() => setHovered(index + 1)}
            />
          ))}
          <span className="ml-2 text-sm font-semibold text-ink-soft">
            {shown > 0 ? `${shown}/5 · ${RATING_LABELS[shown]}` : "Tap to rate"}
          </span>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="review-title">
          Review headline <span className="font-normal normal-case tracking-normal">(optional)</span>
        </label>
        <input id="review-title" name="title" maxLength={160} placeholder="e.g. Fast dispatch and accurate specs" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="review-comment">Your review *</label>
        <textarea
          id="review-comment"
          name="comment"
          rows={4}
          required
          minLength={10}
          maxLength={3000}
          placeholder="How was the quoting process, communication, lead time and product quality?"
          className="textarea"
        />
      </div>
      {state.error && <div className="alert alert-error" role="alert">{state.error}</div>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-ink-soft">Published on {dealerName}&apos;s public profile.</span>
        <SubmitButton className="btn btn-primary" pendingText="Publishing review…">
          Publish review
        </SubmitButton>
      </div>
    </form>
  );
}
