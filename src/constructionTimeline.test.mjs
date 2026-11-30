import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CONSTRUCTION_ENTRIES,
  indexFromTrackPosition,
  trackPositionFromIndex,
} from "./constructionTimeline.ts";

describe("constructionTimeline", () => {
  it("covers June 2025 through November 2026 in order", () => {
    assert.equal(CONSTRUCTION_ENTRIES.length, 18);
    assert.equal(CONSTRUCTION_ENTRIES[0].monthFull, "JUNE 2025");
    assert.equal(CONSTRUCTION_ENTRIES[17].monthFull, "NOVEMBER 2026");
  });

  it("maps track positions directly to month indices and clamps bounds", () => {
    const width = 1700;
    const sepX = trackPositionFromIndex(3, width);
    assert.equal(sepX, 300);

    const mayX = trackPositionFromIndex(11, width);
    assert.equal(mayX, 1100);
    assert.equal(indexFromTrackPosition(mayX, width), 11);
    assert.equal(indexFromTrackPosition(-20, width), 0);
    assert.equal(indexFromTrackPosition(2000, width), 17);
    assert.equal(indexFromTrackPosition(50, 0), 0);
  });
});
