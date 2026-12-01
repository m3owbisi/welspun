import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CONSTRUCTION_ENTRIES,
  FRAMES_PER_TRANSITION,
  TRANSITION_SLUGS,
  hyperlapseFrameSrc,
  indexFromTrackPosition,
  nearestMonthIndex,
  progressFromTrackPosition,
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

  it("maps continuous track positions and resolves month keyframes vs transition frames", () => {
    const width = 1700;
    assert.equal(progressFromTrackPosition(150, width), 1.5);
    assert.equal(progressFromTrackPosition(-50, width), 0);
    assert.equal(progressFromTrackPosition(2000, width), 17);

    // Exact integer positions always return month keyframes, never transition frames
    assert.equal(hyperlapseFrameSrc(0), CONSTRUCTION_ENTRIES[0].src);
    assert.equal(hyperlapseFrameSrc(7), CONSTRUCTION_ENTRIES[7].src);
    assert.equal(hyperlapseFrameSrc(17), CONSTRUCTION_ENTRIES[17].src);

    // Mid-segment positions resolve into /videos/<slug>/frame_0001..0073.webp
    assert.equal(
      hyperlapseFrameSrc(0.5),
      "/videos/jun-jul-2025/frame_0037.webp"
    );
    assert.equal(
      hyperlapseFrameSrc(1.001),
      "/videos/jul-aug-2025/frame_0001.webp"
    );
    assert.equal(
      hyperlapseFrameSrc(16.999),
      "/videos/oct-nov-2026/frame_0073.webp"
    );

    // Nearest keyframe helper always lands on a valid month index
    assert.equal(nearestMonthIndex(0.49), 0);
    assert.equal(nearestMonthIndex(0.51), 1);
    assert.equal(nearestMonthIndex(20), 17);
  });

  it("has all 17 image sequence folders with 73 frames on disk", () => {
    assert.equal(TRANSITION_SLUGS.length, CONSTRUCTION_ENTRIES.length - 1);
    for (const slug of TRANSITION_SLUGS) {
      const dir = path.resolve(process.cwd(), "public", "videos", slug);
      assert.equal(fs.existsSync(dir), true, `Missing folder ${slug}`);
      assert.equal(
        fs.existsSync(path.join(dir, "frame_0001.webp")),
        true,
        `Missing first frame in ${slug}`
      );
      assert.equal(
        fs.existsSync(
          path.join(
            dir,
            `frame_${String(FRAMES_PER_TRANSITION).padStart(4, "0")}.webp`
          )
        ),
        true,
        `Missing last frame in ${slug}`
      );
    }
  });
});
