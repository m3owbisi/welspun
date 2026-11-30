import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

describe("Stage 2 project.json data", () => {
  it("stores brand credit URL and 18 timeline entries in src/data/project.json", () => {
    const raw = fs.readFileSync(
      path.join(root, "src", "data", "project.json"),
      "utf8"
    );
    const data = JSON.parse(raw);
    assert.equal(data.brand.creditName, "The VR Company");
    assert.equal(data.brand.creditUrl, "https://thevrcompany.in/");
    assert.equal(data.timeline.length, 18);
    assert.equal(data.timeline[0].monthFull, "JUNE 2025");
    assert.equal(data.timeline[17].monthFull, "NOVEMBER 2026");
  });
});
