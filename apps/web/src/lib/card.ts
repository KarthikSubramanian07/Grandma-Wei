/**
 * Save the scorecard as an image, rendered in the browser with the same
 * template and renderer the build uses. Loaded only when someone taps save.
 */
import type { CardData, CardFormat } from "@gw/card";
import type { SharePayload } from "./api";

export function cardData(p: SharePayload): CardData {
  return {
    score: p.score,
    grade: p.grade,
    headline: p.headline,
    kind: p.kind,
    pillars: p.pillars,
    chores: p.chores.map((c) => ({ text: c.text, points: c.points, later: c.later })),
    delta: p.delta,
    sample: p.sample,
  };
}

let fontsP: Promise<Uint8Array[]> | null = null;

export async function renderCardPng(data: CardData, format: CardFormat): Promise<Blob> {
  const [{ cardSvg }, render, wasm, ...fontUrls] = await Promise.all([
    import("@gw/card/src/card"),
    import("@gw/card/src/render"),
    import("@resvg/resvg-wasm/index_bg.wasm?url"),
    import("@gw/card/fonts/Newsreader-Light.ttf?url"),
    import("@gw/card/fonts/Newsreader-Regular.ttf?url"),
    import("@gw/card/fonts/Newsreader-Medium.ttf?url"),
    import("@gw/card/fonts/Newsreader-Italic.ttf?url"),
    import("@gw/card/fonts/GeistMono-Regular.ttf?url"),
    import("@gw/card/fonts/GeistMono-Medium.ttf?url"),
    import("@gw/card/fonts/Kalam-Bold.ttf?url"),
  ]);
  await render.initRenderer(await (await fetch(wasm.default)).arrayBuffer());
  fontsP ??= Promise.all(fontUrls.map(async (u) => new Uint8Array(await (await fetch(u.default)).arrayBuffer())));
  const svg = cardSvg(data, format, location.host || "grandma-wei.pages.dev", { grain: false });
  const png = await render.renderPng(svg, await fontsP);
  return new Blob([png as BlobPart], { type: "image/png" });
}

/** Share the image with the OS share sheet when possible, else download it. */
export async function deliverImage(blob: Blob, filename: string, text: string): Promise<"shared" | "downloaded"> {
  const file = new File([blob], filename, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "shared";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}
