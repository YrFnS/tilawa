import { describe, expect, it, vi } from "vitest";

// Stand-ins for the download and the onnxruntime-web load, so the test runs offline and in Node.
vi.mock("../src/runtime/models.js", async (orig) => ({
  ...(await orig<typeof import("../src/runtime/models.js")>()),
  fetchModel: async (o: { registry: { tiers: { tier: string }[] }; tier: string }) => ({
    tier: o.registry.tiers.find((t) => t.tier === o.tier),
    bytes: new Uint8Array(1),
    fromCache: true,
  }),
}));
const seen: (string | undefined)[] = [];
vi.mock("../src/runtime/web.js", async (orig) => ({
  ...(await orig<typeof import("../src/runtime/web.js")>()),
  loadWebModel: async (o: { wasmPaths?: string }) => {
    seen.push(o.wasmPaths);
    throw new Error("no available backend found");
  },
}));

const { createTilawa } = await import("../src/web.js");

describe("web runtime path", () => {
  it("names the default ORT runtime path and the fix when the load fails", async () => {
    const err = await createTilawa({ tier: "lite", assetBase: "https://assets.test/v2/" }).catch((e: unknown) => e);
    expect(err).toMatchObject({ name: "TilawaLoadError", stage: "model" });
    const msg = (err as Error).message;
    expect(seen.at(-1)).toMatch(/^https:\/\/assets\.test\/v2\/runtime\/ort\/\d+\.\d+\.\d+.*\/$/);
    expect(msg).toContain("no available backend found");
    expect(msg).toContain(seen.at(-1)!);
    expect(msg).toContain("https://assets.test/v2/manifest.json");
  });

  it("leaves the error alone when the app chose wasmPaths", async () => {
    const err = await createTilawa({ tier: "lite", wasmPaths: "/ort/" }).catch((e: unknown) => e);
    expect(seen.at(-1)).toBe("/ort/");
    expect((err as Error).message).not.toContain("manifest.json");
  });
});
