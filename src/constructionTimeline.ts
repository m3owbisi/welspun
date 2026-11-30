import projectData from "./data/project.json" with { type: "json" };
import type { ConstructionEntry } from "./types/project";

export type { ConstructionEntry };

export const CONSTRUCTION_ENTRIES: ConstructionEntry[] =
  projectData.timeline as ConstructionEntry[];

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
