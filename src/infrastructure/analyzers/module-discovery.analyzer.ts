import { ModuleCandidate, ModuleDiscoveryResult } from "../../domain/models/module-discovery.js";

interface ModuleFolderSnapshot {
    name: string;
    path: string;
    directories: string[];
    files: string[];
}

interface AnalyzeModuleDiscoveryInput {
    projectName: string;
    srcDirectories: string[];
    srcSnapshots: ModuleFolderSnapshot[];
    modulesFolderSnapshots: ModuleFolderSnapshot[];
}

const TECHNICAL_LAYER_NAMES = new Set([
    "application",
    "domain",
    "infrastructure",
    "server",
    "shared",
    "api",
    "controllers",
    "services",
    "repositories",
    "core"
]);

export function analyzeModuleDiscovery({
    projectName,
    srcDirectories,
    srcSnapshots,
    modulesFolderSnapshots
}: AnalyzeModuleDiscoveryInput): ModuleDiscoveryResult {
    const moduleRoots: ModuleCandidate[] = [];
    const summary: string[] = [];
    const risks: string[] = [];

    for (const dir of srcDirectories) {
        if (TECHNICAL_LAYER_NAMES.has(dir)) {
            const snapshot = srcSnapshots.find((item) => item.name === dir);

            const indicators = [
                ...(snapshot?.directories ?? []).slice(0, 5),
                ...(snapshot?.files ?? []).slice(0, 5)
            ];

            const notes: string[] = [];

            if (dir === "application") {
                notes.push("Contains application orchestration logic or use cases.");
            }

            if (dir === "domain") {
                notes.push("Contains business rules, entities, or domain-level abstractions.");
            }

            if (dir === "infrastructure") {
                notes.push("Contains infrastructure concerns such as persistence or external integrations.");
            }

            if (dir === "server" || dir === "api") {
                notes.push("Looks like an interface or transport layer.");
            }

            if (dir === "shared") {
                notes.push("Contains shared or cross-cutting code.");
            }

            moduleRoots.push({
                name: dir,
                path: `src/${dir}`,
                kind: "technical-layer",
                indicators,
                notes
            });
        }
    }

    for (const snapshot of modulesFolderSnapshots) {
        const indicators = [
            ...snapshot.directories.slice(0, 5),
            ...snapshot.files.slice(0, 5)
        ];

        const notes: string[] = [];

        if (snapshot.directories.includes("application")) {
            notes.push("Contains an internal application layer.");
        }

        if (snapshot.directories.includes("domain")) {
            notes.push("Contains an internal domain layer.");
        }

        if (snapshot.directories.includes("infrastructure")) {
            notes.push("Contains an internal infrastructure layer.");
        }

        if (snapshot.files.some((file) => file.endsWith(".controller.ts"))) {
            notes.push("Contains controller files.");
        }

        if (snapshot.files.some((file) => file.endsWith(".service.ts"))) {
            notes.push("Contains service files.");
        }

        moduleRoots.push({
            name: snapshot.name,
            path: snapshot.path,
            kind: "feature-module",
            indicators,
            notes
        });
    }

    if (modulesFolderSnapshots.length > 0) {
        summary.push("Feature-oriented modules were detected under src/modules.");
    }

    const technicalLayersDetected = moduleRoots.filter(
        (item) => item.kind === "technical-layer"
    ).length;

    if (technicalLayersDetected > 0 && modulesFolderSnapshots.length === 0) {
        summary.push("The repository appears to be organized primarily by technical layers.");
    }

    if (moduleRoots.length === 0) {
        risks.push("No module roots were detected using the current heuristics.");
    }

    if (technicalLayersDetected > 0 && modulesFolderSnapshots.length > 0) {
        summary.push("The repository mixes technical layers with feature-oriented modules.");
    }

    return {
        projectName,
        moduleRoots,
        summary,
        risks
    };
}
