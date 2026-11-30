export interface ConstructionEntry {
  id: string;
  src: string;
  year: 2025 | 2026;
  monthShort: string;
  monthFull: string;
  stage: number;
  floorsCompleted: number;
  milestone: string;
  completionPct: number;
}

export interface ProjectData {
  brand: {
    creditName: string;
    creditUrl: string;
  };
  timeline: ConstructionEntry[];
}
