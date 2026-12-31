import { createApp, initEngine, type Env } from "@gw/server";
// Wrangler bundles .wasm imports as compiled WebAssembly modules.
import qiWasm from "@gw/qi/qi_bg.wasm";

initEngine(qiWasm);

const app = createApp();

// Hono 5 dropped its Pages adapter. A Pages context already carries what fetch needs.
export const onRequest: PagesFunction<Env> = (ctx) => app.fetch(ctx.request, ctx.env, ctx);
