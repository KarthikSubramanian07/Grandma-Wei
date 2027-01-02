/** The qi engine in the browser: the same Rust that scores on the server. */
import init, { flowField, imagine, read } from "@gw/qi";
import wasmUrl from "@gw/qi/qi_bg.wasm?url";
import type { ChoreId, Reading, Scene } from "@gw/schema";

let ready: Promise<unknown> | null = null;
export const qiReady = () => (ready ??= init({ module_or_path: wasmUrl }));

export const qi = {
  read: (s: Scene): Reading => JSON.parse(read(JSON.stringify(s))),
  imagine: (s: Scene, chores: string[]): Scene => JSON.parse(imagine(JSON.stringify(s), JSON.stringify(chores))),
  field: (s: Scene, w: number, h: number): Float32Array => flowField(JSON.stringify(s), w, h),
};

/**
 * Which chores still have to be done before this one moves the score. A room can
 * have several deal-breakers and the engine names one at a time, so fix each and ask again.
 */
export function waitsFor(scene: Scene, done: Iterable<ChoreId>, id: ChoreId): ChoreId[] {
  const fixed = [...done].filter((d) => d !== id);
  const waits: ChoreId[] = [];
  for (;;) {
    const next = qi.read(qi.imagine(scene, fixed)).chores.find((c) => c.id === id)?.blocked_by;
    if (!next || fixed.includes(next)) return waits;
    fixed.push(next);
    waits.push(next);
  }
}
