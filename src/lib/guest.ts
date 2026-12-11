/**
 * A signed-out visitor has no account, so the browser gets its own anonymous id.
 * Searches and views carry it, which lets "Picked for you" follow what a guest
 * is looking at without storing anything about a person.
 *
 * The id lives in localStorage and is sent as the x-guest-id header. The server
 * only accepts the shape below, so nothing else can be used as one.
 */
const STORAGE_KEY = "electro-guest";
const GUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

function randomId(): string | null {
  if (typeof crypto === "undefined") return null;
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return null;
}

export function getGuestId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && GUEST_ID_PATTERN.test(saved)) return saved;
    const created = randomId();
    if (!created) return null;
    window.localStorage.setItem(STORAGE_KEY, created);
    return created;
  } catch {
    return null;
  }
}

export function guestIdFromRequest(request: {
  headers: { get(name: string): string | null };
}): string | null {
  const value = request.headers.get("x-guest-id");
  return value && GUEST_ID_PATTERN.test(value) ? value : null;
}
