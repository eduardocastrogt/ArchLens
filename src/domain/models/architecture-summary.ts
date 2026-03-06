export interface ArchitectureSummary {
    projectName: string;
    structureType: "single-project" | "workspace" | "unknown";
    architectureStyle: "layered" | "modular" | "monolithic" | "unknown";
    mainDirectories: string[];
    detectedLayers: string[];
    entryPoints: string[];
    findings: string[];
    risks: string[];
}
