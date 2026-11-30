import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  isFullscreenSupported,
  shouldShowRotatePrompt,
} from "./pwaHelpers.ts";

const root = path.resolve(import.meta.dirname, "..");

describe("Stage 1 PWA & viewport", () => {
  it("defines a valid fullscreen landscape manifest with PNG icons", () => {
    const raw = fs.readFileSync(
      path.join(root, "public", "manifest.webmanifest"),
      "utf8"
    );
    const manifest = JSON.parse(raw);
    assert.equal(manifest.name, "Welspun");
    assert.equal(manifest.start_url, "/");
    assert.equal(manifest.scope, "/");
    assert.equal(manifest.display, "fullscreen");
    assert.deepEqual(manifest.display_override, ["fullscreen", "standalone"]);
    assert.equal(manifest.orientation, "landscape");

    const sizes = manifest.icons.map((i) => i.sizes);
    assert.ok(sizes.includes("192x192"));
    assert.ok(sizes.includes("512x512"));
    assert.ok(
      manifest.icons.some(
        (i) => i.sizes === "512x512" && i.purpose?.includes("maskable")
      )
    );
    for (const icon of manifest.icons) {
      assert.equal(icon.type, "image/png");
    }
  });

  it("provides a hand-written service worker that does not precache progress frames", () => {
    const sw = fs.readFileSync(path.join(root, "public", "sw.js"), "utf8");
    assert.ok(sw.includes("install"));
    assert.ok(sw.includes("fetch"));
    const shellBlock = sw.split("SHELL_ASSETS")[1].split("];")[0];
    assert.ok(!shellBlock.includes("/images/progress/"));
  });

  it("feature-detects fullscreen support safely", () => {
    assert.equal(isFullscreenSupported({ fullscreenEnabled: true }), true);
    assert.equal(isFullscreenSupported({ fullscreenEnabled: false }), false);
    assert.equal(isFullscreenSupported({}), false);
    assert.equal(isFullscreenSupported(undefined), false);
  });

  it("prompts to rotate only in portrait viewports", () => {
    assert.equal(shouldShowRotatePrompt(375, 812), true);
    assert.equal(shouldShowRotatePrompt(844, 390), false);
    assert.equal(shouldShowRotatePrompt(1920, 1080), false);
  });
});
