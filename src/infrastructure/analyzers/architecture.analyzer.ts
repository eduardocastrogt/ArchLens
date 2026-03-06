import { ArchitectureSummary } from "../../domain/models/architecture-summary.js";

interface AnalyzeArchitectureInput {
    projectName: string;
    topLevelDirectories: string[];
    srcDirectories: string[];
    entryPoints: string[];
}

export function analyzeArchitecture({
    projectName,
    topLevelDirectories,
    srcDirectories,
    entryPoints
}: AnalyzeArchitectureInput): ArchitectureSummary {
    const hasSrc = topLevelDirectories.includes("src");
    const hasApps = topLevelDirectories.includes("apps");
    const hasPackages = topLevelDirectories.includes("packages");
    const hasLibs = topLevelDirectories.includes("libs");

    const structureType: ArchitectureSummary["structureType"] =
        hasApps || hasPackages || hasLibs ? "workspace" : hasSrc ? "single-project" : "unknown";

    const findings: string[] = [];
    const risks: string[] = [];
    const detectedLayers: string[] = [];

    const knownLayerNames = [
        "server",
        "api",
        "controllers",
        "application",
        "domain",
        "infrastructure",
        "shared",
        "core",
        "modules",
        "services",
        "repositories"
    ];

    for (const dir of srcDirectories) {
        if (knownLayerNames.includes(dir)) {
            detectedLayers.push(dir);
        }
    }

    const hasApplication = srcDirectories.includes("application");
    const hasDomain = srcDirectories.includes("domain");
    const hasInfrastructure = srcDirectories.includes("infrastructure");
    const hasServer = srcDirectories.includes("server");
    const hasModules = srcDirectories.includes("modules");

    let architectureStyle: ArchitectureSummary["architectureStyle"] = "unknown";

    if (hasApplication && hasDomain && hasInfrastructure) {
        architectureStyle = "layered";
        findings.push(
            "The project appears to follow a layered architecture with clear separation of concerns."
        );
    }

    if (hasModules) {
        if (architectureStyle === "unknown") {
            architectureStyle = "modular";
        }

        findings.push("A modules directory was detected, which may indicate modular organization.");
    }

    if (hasServer) {
        findings.push("A server or interface adapter layer seems to be present.");
    }

    if (structureType === "workspace") {
        findings.push("The repository appears to have a workspace or monorepo-like structure.");
    }

    if (entryPoints.length === 0) {
        risks.push("No conventional entry point was detected.");
    }

    if (!hasApplication && !hasDomain && !hasInfrastructure && !hasModules) {
        architectureStyle = "monolithic";
        findings.push(
            "No clear architectural layers were detected; the project may be monolithic or use custom conventions."
        );
    }

    if (detectedLayers.length === 0) {
        risks.push("No recognizable architectural layer folders were detected under src/.");
    }

    if (!srcDirectories.length && hasSrc) {
        risks.push("The src/ folder exists but no subdirectories were detected.");
    }

    return {
        projectName,
        structureType,
        architectureStyle,
        mainDirectories: topLevelDirectories,
        detectedLayers,
        entryPoints,
        findings,
        risks
    };
}
