import path from "node:path";
import { ProjectSummary } from "../../domain/models/proyect-summary.js";
import {
  findLikelyEntryPoints,
  listKeyFiles,
  listTopLevelDirectories,
  pathExists,
  readJsonFile
} from "../../infrastructure/filesystem/repo-reader.js";
import {
  detectFrameworksFromPackageJson,
  inferLanguagesFromPackageJson
} from "../../infrastructure/analyzers/package-json.analizer.js";
import { inferNotesFromFolders } from "../../infrastructure/analyzers/folder-structure.analyzer.js";

type PackageJson = {
  name?: string;
  packageManager?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

export async function scanRepository(rootPath: string): Promise<ProjectSummary> {
  const normalizedRoot = path.resolve(rootPath);

  const exists = await pathExists(normalizedRoot);
  if (!exists) {
    throw new Error(`The provided path does not exist: ${normalizedRoot}`);
  }

  const packageJsonPath = path.join(normalizedRoot, "package.json");
  const packageJson = await readJsonFile<PackageJson>(packageJsonPath);

  const topLevelDirectories = await listTopLevelDirectories(normalizedRoot);
  const keyFiles = await listKeyFiles(normalizedRoot);
  const entryPoints = await findLikelyEntryPoints(normalizedRoot);

  const frameworks = detectFrameworksFromPackageJson(packageJson);
  const notes = inferNotesFromFolders(topLevelDirectories);

  if (frameworks.length === 0) {
    notes.push("No known framework detected from package.json dependencies.");
  }

  return {
    rootPath: normalizedRoot,
    projectName: packageJson?.name ?? path.basename(normalizedRoot),
    languages: inferLanguagesFromPackageJson(),
    frameworks,
    packageManager: packageJson?.packageManager ?? null,
    keyFiles,
    topLevelDirectories,
    entryPoints,
    notes
  };
}
