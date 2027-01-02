/** The qi engine in the browser: the same Rust that scores on the server. */
import init, { flowField, imagine, read } from "@gw/qi";
import wasmUrl from "@gw/qi/qi_bg.wasm?url";
import type { Reading, Scene } from "@gw/schema";

let ready: Promise<unknown> | null = null;
export const qiReady = () => (ready ??= init({ module_or_path: wasmUrl }));

export const qi = {
  read: (s: Scene): Reading => JSON.parse(read(JSON.stringify(s))),
  imagine: (s: Scene, chores: string[]): Scene => JSON.parse(imagine(JSON.stringify(s), JSON.stringify(chores))),
  field: (s: Scene, w: number, h: number): Float32Array => flowField(JSON.stringify(s), w, h),
};
