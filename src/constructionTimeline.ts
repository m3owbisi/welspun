import projectData from "./data/project.json" with { type: "json" };
import type { ConstructionEntry } from "./types/project";

export type { ConstructionEntry };

export const CONSTRUCTION_ENTRIES: ConstructionEntry[] =
  projectData.timeline as ConstructionEntry[];

export const TRANSITION_SLUGS = [
  "jun-jul-2025",
  "jul-aug-2025",
  "aug-sep-2025",
  "sep-oct-2025",
  "oct-nov-2025",
  "nov-dec-2025",
  "dec-jan-2025",
  "jan-feb-2026",
  "feb-mar-2026",
  "mar-apr-2026",
  "apr-may-2026",
  "may-jun-2026",
  "jun-jul-2026",
  "jul-aug-2026",
  "aug-sep-2026",
  "sep-oct-2026",
  "oct-nov-2026",
] as const;

export const FRAMES_PER_TRANSITION = 73;

export function progressFromTrackPosition(
  offsetX: number,
  trackWidth: number,
  count: number = CONSTRUCTION_ENTRIES.length
): number {
  if (count <= 1 || trackWidth <= 0) return 0;
  const clampedX = Math.max(0, Math.min(trackWidth, offsetX));
  return (clampedX / trackWidth) * (count - 1);
}

export function nearestMonthIndex(
  progress: number,
  count: number = CONSTRUCTION_ENTRIES.length
): number {
  if (count <= 1) return 0;
  return Math.max(0, Math.min(count - 1, Math.round(progress)));
}

export function hyperlapseFrameSrc(
  progress: number,
  entries: ConstructionEntry[] = CONSTRUCTION_ENTRIES
): string {
  const maxIndex = Math.max(0, entries.length - 1);
  const clamped = Math.max(0, Math.min(maxIndex, progress));
  const nearest = Math.round(clamped);

  // Snap exact/near-integer positions to the month keyframe image.
  if (Math.abs(clamped - nearest) < 1e-4) {
    return entries[nearest]?.src ?? "";
  }

  const segIndex = Math.min(TRANSITION_SLUGS.length - 1, Math.floor(clamped));
  const slug = TRANSITION_SLUGS[segIndex];
  const localFrac = clamped - segIndex;
  const frameNum = Math.min(
    FRAMES_PER_TRANSITION,
    Math.max(1, Math.round(localFrac * (FRAMES_PER_TRANSITION - 1)) + 1)
  );
  return `/videos/${slug}/frame_${String(frameNum).padStart(4, "0")}.webp`;
}

export function indexFromTrackPosition(
  offsetX: number,
  trackWidth: number,
  count: number = CONSTRUCTION_ENTRIES.length
): number {
  if (count <= 1 || trackWidth <= 0) return 0;
  const clampedX = Math.max(0, Math.min(trackWidth, offsetX));
  const raw = Math.round((clampedX / trackWidth) * (count - 1));
  return Math.max(0, Math.min(count - 1, raw));
}

export function trackPositionFromIndex(
  index: number,
  trackWidth: number,
  count: number = CONSTRUCTION_ENTRIES.length
): number {
  if (count <= 1 || trackWidth <= 0) return 0;
  const clampedIdx = Math.max(0, Math.min(count - 1, index));
  return (clampedIdx / (count - 1)) * trackWidth;
}
