export interface ModuleCandidate {
    name: string;
    path: string;
    kind: "feature-module" | "technical-layer" | "unknown";
    indicators: string[];
    notes: string[];
}

export interface ModuleDiscoveryResult {
    projectName: string;
    moduleRoots: ModuleCandidate[];
    summary: string[];
    risks: string[];
}
