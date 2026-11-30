import projectData from "../data/project.json";
import type { ProjectData } from "../types/project";

export function useProject(): ProjectData {
  return projectData as ProjectData;
}
