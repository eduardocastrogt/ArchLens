import path from "node:path";
import { ArchitectureSummary } from "../../domain/models/architecture-summary.js";
import {
    findLikelyEntryPoints,
    listDirectoriesAtPath,
    listTopLevelDirectories,
    pathExists,
    readJsonFile
} from "../../infrastructure/filesystem/repo-reader.js";
import { analyzeArchitecture } from "../../infrastructure/analyzers/architecture.analyzer.js";

type PackageJson = {
    name?: string;
};

export async function summarizeArchitecture(rootPath: string): Promise<ArchitectureSummary> {
    const normalizedRoot = path.resolve(rootPath);

    const exists = await pathExists(normalizedRoot);
    if (!exists) {
        throw new Error(`The provided path does not exist: ${normalizedRoot}`);
    }

    const packageJsonPath = path.join(normalizedRoot, "package.json");
    const packageJson = await readJsonFile<PackageJson>(packageJsonPath);

    const topLevelDirectories = await listTopLevelDirectories(normalizedRoot);
    const srcDirectories = await listDirectoriesAtPath(path.join(normalizedRoot, "src"));
    const entryPoints = await findLikelyEntryPoints(normalizedRoot);

    return analyzeArchitecture({
        projectName: packageJson?.name ?? path.basename(normalizedRoot),
        topLevelDirectories,
        srcDirectories,
        entryPoints
    });
}
