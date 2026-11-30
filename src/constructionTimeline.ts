// ============================================================================
// 1. TYPES & SINGLE SOURCE OF TRUTH DATASET (JUNE 2025 – JUNE 2026)
// ============================================================================


export interface ConstructionEntry {
  id: string;
  src: string;
  year: 2025 | 2026;
  monthShort: string;
  monthFull: string;
  stage: number; // 1..13 progressive construction state
  floorsCompleted: number; // 0..18 storeys
  milestone: string;
  completionPct: number;
}

export const CONSTRUCTION_ENTRIES: ConstructionEntry[] = [
  {
    id: "2025-06",
    src: "/images/progress/2025-06.webp",
    year: 2025,
    monthShort: "JUN",
    monthFull: "JUNE 2025",
    stage: 1,
    floorsCompleted: 0,
    milestone: "Deep Excavation, Shoring & Foundation Raft Piling",
    completionPct: 8,
  },
  {
    id: "2025-07",
    src: "/images/progress/2025-07.webp",
    year: 2025,
    monthShort: "JUL",
    monthFull: "JULY 2025",
    stage: 2,
    floorsCompleted: 0,
    milestone: "Sub-Structure Retaining Walls & Tower Crane 1 Mast",
    completionPct: 14,
  },
  {
    id: "2025-08",
    src: "/images/progress/2025-08.webp",
    year: 2025,
    monthShort: "AUG",
    monthFull: "AUGUST 2025",
    stage: 3,
    floorsCompleted: 1,
    milestone: "Lower Podium Deck Casting & Starter Columns",
    completionPct: 21,
  },
  {
    id: "2025-09",
    src: "/images/progress/2025-09.webp",
    year: 2025,
    monthShort: "SEP",
    monthFull: "SEPTEMBER 2025",
    stage: 4,
    floorsCompleted: 3,
    milestone: "Multi-Level Podium Completion & Dual Crane Setup",
    completionPct: 28,
  },
  {
    id: "2025-10",
    src: "/images/progress/2025-10.webp",
    year: 2025,
    monthShort: "OCT",
    monthFull: "OCTOBER 2025",
    stage: 5,
    floorsCompleted: 5,
    milestone: "Typical Tower Floor Cycle — Floors 4 & 5 Slabs",
    completionPct: 36,
  },
  {
    id: "2025-11",
    src: "/images/progress/2025-11.webp",
    year: 2025,
    monthShort: "NOV",
    monthFull: "NOVEMBER 2025",
    stage: 6,
    floorsCompleted: 7,
    milestone: "Core Shear Walls & Floors 6–7 Concrete Framing",
    completionPct: 44,
  },
  {
    id: "2025-12",
    src: "/images/progress/2025-12.webp",
    year: 2025,
    monthShort: "DEC",
    monthFull: "DECEMBER 2025",
    stage: 7,
    floorsCompleted: 9,
    milestone: "9th Floor Slab Milestone & Lower Wing Masonry",
    completionPct: 52,
  },
  {
    id: "2026-01",
    src: "/images/progress/2026-01.webp",
    year: 2026,
    monthShort: "JAN",
    monthFull: "JANUARY 2026",
    stage: 8,
    floorsCompleted: 11,
    milestone: "Floors 10–11 Superstructure & Perimeter Safety Mesh",
    completionPct: 61,
  },
  {
    id: "2026-02",
    src: "/images/progress/2026-02.webp",
    year: 2026,
    monthShort: "FEB",
    monthFull: "FEBRUARY 2026",
    stage: 9,
    floorsCompleted: 13,
    milestone: "Twin Tower Wings Rising — Floors 12–13 Columns",
    completionPct: 70,
  },
  {
    id: "2026-03",
    src: "/images/progress/2026-03.webp",
    year: 2026,
    monthShort: "MAR",
    monthFull: "MARCH 2026",
    stage: 10,
    floorsCompleted: 15,
    milestone: "Floors 14–15 Structural Frame & Green Debris Netting",
    completionPct: 79,
  },
  {
    id: "2026-04",
    src: "/images/progress/2026-04.webp",
    year: 2026,
    monthShort: "APR",
    monthFull: "APRIL 2026",
    stage: 11,
    floorsCompleted: 17,
    milestone: "Floors 16–17 Slab Pour & Lower Facade Glazing",
    completionPct: 87,
  },
  {
    id: "2026-05",
    src: "/images/progress/2026-05.webp",
    year: 2026,
    monthShort: "MAY",
    monthFull: "MAY 2026",
    stage: 12,
    floorsCompleted: 18,
    milestone: "18-Storey Structural Topping Out & Curtain Wall",
    completionPct: 94,
  },
  {
    id: "2026-06",
    src: "/images/progress/2026-06.webp",
    year: 2026,
    monthShort: "JUN",
    monthFull: "JUNE 2026",
    stage: 13,
    floorsCompleted: 18,
    milestone: "Architectural Crown, Full Facade & Podium Finish",
    completionPct: 96,
  },
  {
    id: "2026-07",
    src: "/images/progress/2026-07.webp",
    year: 2026,
    monthShort: "JUL",
    monthFull: "JULY 2026",
    stage: 14,
    floorsCompleted: 18,
    milestone: "External Facade Cladding & Terrace Works",
    completionPct: 97,
  },
  {
    id: "2026-08",
    src: "/images/progress/2026-08.webp",
    year: 2026,
    monthShort: "AUG",
    monthFull: "AUGUST 2026",
    stage: 15,
    floorsCompleted: 18,
    milestone: "Facade Finishing & Services Integration",
    completionPct: 98,
  },
  {
    id: "2026-09",
    src: "/images/progress/2026-09.webp",
    year: 2026,
    monthShort: "SEP",
    monthFull: "SEPTEMBER 2026",
    stage: 16,
    floorsCompleted: 18,
    milestone: "Tower Envelope Completion & MEP Commissioning",
    completionPct: 98,
  },
  {
    id: "2026-10",
    src: "/images/progress/2026-10.webp",
    year: 2026,
    monthShort: "OCT",
    monthFull: "OCTOBER 2026",
    stage: 17,
    floorsCompleted: 18,
    milestone: "Interior Fit-Out & Landscape Podium Progress",
    completionPct: 99,
  },
  {
    id: "2026-11",
    src: "/images/progress/2026-11.webp",
    year: 2026,
    monthShort: "NOV",
    monthFull: "NOVEMBER 2026",
    stage: 18,
    floorsCompleted: 18,
    milestone: "Final Facade Detailing & Site Finishing",
    completionPct: 100,
  },
];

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

