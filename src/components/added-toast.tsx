"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "@/components/providers";

/** How long the confirmation stays on screen when nothing is hovered. */
const LIFETIME = 5000;

/**
 * The confirmation that appears after something lands in the cart or the
 * wishlist: what was added, and a way to go look at it. A signed-out visitor
 * gets the sign-in prompt instead, so the two never show together.
 */
export function AddedToast() {
  const { notice, dismissNotice } = useStore();
  const [paused, setPaused] = useState(false);
  const noticeId = notice?.id ?? 0;

  useEffect(() => {
    if (!noticeId || paused) return;
    const timer = window.setTimeout(dismissNotice, LIFETIME);
    return () => window.clearTimeout(timer);
  }, [noticeId, paused, dismissNotice]);

  // Hovering or tabbing into the popup holds it open so it can be read.
  const hold = () => setPaused(true);
  const release = () => setPaused(false);

  return (
    <div className="added-toast-layer" aria-live="polite" aria-atomic="true">
      {notice && (
        <div
          className="added-toast"
          key={notice.id}
          onMouseEnter={hold}
          onMouseLeave={release}
          onFocus={hold}
          onBlur={release}
        >
          <img className="added-toast-thumb" src={notice.product.image} alt="" />
          <div className="added-toast-copy">
            <b>
              {notice.kind === "cart"
                ? "Added to your cart"
                : "Saved to your wishlist"}
            </b>
            <span>{notice.product.name}</span>
          </div>
          <Link
            className="added-toast-action"
            href={notice.kind === "cart" ? "/cart" : "/wishlist"}
            onClick={dismissNotice}
          >
            {notice.kind === "cart" ? "View cart" : "View wishlist"}
          </Link>
          <button
            type="button"
            className="added-toast-close"
            onClick={dismissNotice}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
