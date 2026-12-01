/**
 * Where the hub is (2026-12-01).
 *
 * This site is public, so anything compiled into it can be read by anyone. The hub's
 * private address therefore lives only in this device's storage, under one key.
 *
 * Only `seed` ever writes that key, and only when it is empty — no link, no settings
 * field, nothing typed can move where the night notes go.
 */
const KEY = "hubOrigin_v1";

/** An https origin, or "" — anything else in storage is ignored. */
function clean(v: string | null): string {
  if (!v) return "";
  try {
    const u = new URL(v);
    return u.protocol === "https:" ? u.origin : "";
  } catch {
    return "";
  }
}

/** The hub address saved on this device, or "" when this device has none. */
export function hubOrigin(): string {
  try {
    return clean(localStorage.getItem(KEY));
  } catch {
    return "";
  }
}

/** Save `origin` as this device's hub address — only if none is saved yet. */
export function seedHubOrigin(origin: string): void {
  try {
    if (!hubOrigin() && clean(origin)) localStorage.setItem(KEY, clean(origin));
  } catch {
    /* storage blocked: the app still runs, sends just wait */
  }
}
