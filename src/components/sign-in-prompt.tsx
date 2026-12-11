"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/components/providers";

/**
 * Shown when a signed-out visitor tries to add to the cart or save a product.
 * The intent is held in the store, so signing in finishes it instead of
 * dropping the item.
 */
export function SignInPrompt() {
  const { authPrompt, dismissAuthPrompt } = useStore();
  const pathname = usePathname();
  if (!authPrompt) return null;
  if (pathname === "/login" || pathname === "/signup") return null;
  return (
    <div className="signin-prompt" role="alert">
      <p>{authPrompt}</p>
      <Link className="btn" href="/login">
        Sign in
      </Link>
      <button
        type="button"
        className="signin-prompt-close"
        onClick={dismissAuthPrompt}
        aria-label="Dismiss"
      >
        ×
      </button>
    </div>
  );
}
