export interface DetectedFramework {
  name: string;
  confidence: "high" | "medium" | "low";
  reason: string;
}

export interface ProjectSummary {
  rootPath: string;
  projectName: string;
  languages: string[];
  frameworks: DetectedFramework[];
  packageManager: string | null;
  keyFiles: string[];
  topLevelDirectories: string[];
  entryPoints: string[];
  notes: string[];
}
