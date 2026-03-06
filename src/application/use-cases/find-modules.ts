import path from "node:path";
import { ModuleDiscoveryResult } from "../../domain/models/module-discovery.js";
import { analyzeModuleDiscovery } from "../../infrastructure/analyzers/module-discovery.analyzer.js";
import {
    listDirectoriesAndFilesAtPath,
    listDirectoriesAtPath,
    pathExists,
    readJsonFile
} from "../../infrastructure/filesystem/repo-reader.js";

type PackageJson = {
    name?: string;
};

export async function findModules(rootPath: string): Promise<ModuleDiscoveryResult> {
    const normalizedRoot = path.resolve(rootPath);

    const exists = await pathExists(normalizedRoot);
    if (!exists) {
        throw new Error(`The provided path does not exist: ${normalizedRoot}`);
    }

    const packageJsonPath = path.join(normalizedRoot, "package.json");
    const packageJson = await readJsonFile<PackageJson>(packageJsonPath);

    const srcPath = path.join(normalizedRoot, "src");
    const srcDirectories = await listDirectoriesAtPath(srcPath);

    const srcSnapshots = await Promise.all(
        srcDirectories.map(async (dir) => {
            const targetPath = path.join(srcPath, dir);
            const content = await listDirectoriesAndFilesAtPath(targetPath);

            return {
                name: dir,
                path: `src/${dir}`,
                directories: content.directories,
                files: content.files
            };
        })
    );

    const modulesPath = path.join(srcPath, "modules");
    const moduleDirectories = await listDirectoriesAtPath(modulesPath);

    const modulesFolderSnapshots = await Promise.all(
        moduleDirectories.map(async (dir) => {
            const targetPath = path.join(modulesPath, dir);
            const content = await listDirectoriesAndFilesAtPath(targetPath);

            return {
                name: dir,
                path: `src/modules/${dir}`,
                directories: content.directories,
                files: content.files
            };
        })
    );

    return analyzeModuleDiscovery({
        projectName: packageJson?.name ?? path.basename(normalizedRoot),
        srcDirectories,
        srcSnapshots,
        modulesFolderSnapshots
    });
}
