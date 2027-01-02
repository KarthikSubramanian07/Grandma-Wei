/**
 * Rate limiting: readings and shared links per visitor per hour, and a global
 * daily cap on readings so a busy day can't run up an unbounded bill. Visitors
 * are keyed by a salted hash of their IP; the IP itself is never written down.
 */

import { sha256 } from "./sign";
import type { Store } from "./store";

export interface LimitResult {
  ok: boolean;
  reason?: "visitor" | "daily";
}

/** Count one more of something (`v` readings, `s` shared links) for this visitor; false once they're over. */
export async function withinHour(
  store: Store,
  what: "v" | "s",
  ip: string,
  salt: string,
  perHour: number,
  now = Date.now(),
): Promise<boolean> {
  const hour = Math.floor(now / 3_600_000);
  const visitor = await sha256(`${salt}:${ip}`);
  const n = await store.bump(`${what}:${visitor}`, hour, perHour);
  // Now and then, forget old visitor counters.
  if (hour % 7 === 0 && n === 1) await store.sweep(`${what}:`, hour - 48).catch(() => {});
  return n <= perHour;
}

export async function checkLimit(
  store: Store | null,
  ip: string,
  salt: string,
  perHour: number,
  perDay: number,
  now = Date.now(),
): Promise<LimitResult> {
  if (!store) return { ok: true };
  const day = Math.floor(now / 86_400_000);
  // A turned-away visitor must not use up everyone else's day.
  if (!(await withinHour(store, "v", ip, salt, perHour, now))) return { ok: false, reason: "visitor" };
  if ((await store.bump("global", day, perDay)) > perDay) return { ok: false, reason: "daily" };
  return { ok: true };
}
