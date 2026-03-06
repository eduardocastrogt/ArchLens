import { access, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import fg from "fast-glob";

const DEFAULT_IGNORED_DIRECTORIES = new Set([
    ".git",
    ".next",
    ".turbo",
    ".idea",
    ".vscode",
    "node_modules",
    "build",
    "dist",
    "coverage"
]);

export async function pathExists(targetPath: string): Promise<boolean> {
    try {
        await access(targetPath);
        return true;
    } catch {
        return false;
    }
}

export async function readJsonFile<T>(filePath: string): Promise<T | null> {
    try {
        const raw = await readFile(filePath, "utf-8");
        return JSON.parse(raw) as T;
    } catch {
        return null;
    }
}

export async function listTopLevelDirectories(rootPath: string): Promise<string[]> {
    const entries = await readdir(rootPath, { withFileTypes: true });

    return entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .filter((name) => !DEFAULT_IGNORED_DIRECTORIES.has(name))
        .sort((a, b) => a.localeCompare(b));
}

export async function listDirectoriesAtPath(targetPath: string): Promise<string[]> {
    const exists = await pathExists(targetPath);
    if (!exists) return [];

    const entries = await readdir(targetPath, { withFileTypes: true });

    return entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .filter((name) => !DEFAULT_IGNORED_DIRECTORIES.has(name))
        .sort((a, b) => a.localeCompare(b));
}

export async function listKeyFiles(rootPath: string): Promise<string[]> {
    const candidates = [
        "package.json",
        "tsconfig.json",
        "nest-cli.json",
        "project.json",
        "workspace.json",
        "pnpm-workspace.yaml",
        "turbo.json",
        "nx.json",
        "docker-compose.yml",
        "Dockerfile",
        "README.md",
        "openapi.yaml",
        "openapi.yml",
        "swagger.json"
    ];

    const found: string[] = [];

    for (const file of candidates) {
        const fullPath = path.join(rootPath, file);
        if (await pathExists(fullPath)) {
            found.push(file);
        }
    }

    return found;
}

export async function findLikelyEntryPoints(rootPath: string): Promise<string[]> {
    const matches = await fg(
        [
            "src/main.ts",
            "src/index.ts",
            "src/app.ts",
            "src/server.ts",
            "main.ts",
            "index.ts"
        ],
        {
            cwd: rootPath,
            onlyFiles: true,
            dot: false
        }
    );

    return matches.sort((a, b) => a.localeCompare(b));
}

export async function listFilesAtPath(targetPath: string): Promise<string[]> {
    const exists = await pathExists(targetPath);
    if (!exists) return [];

    const entries = await readdir(targetPath, { withFileTypes: true });

    return entries
        .filter((entry) => entry.isFile())
        .map((entry) => entry.name)
        .sort((a, b) => a.localeCompare(b));
}

export async function listDirectoriesAndFilesAtPath(targetPath: string): Promise<{
    directories: string[];
    files: string[];
}> {
    const exists = await pathExists(targetPath);
    if (!exists) {
        return {
            directories: [],
            files: []
        };
    }

    const entries = await readdir(targetPath, { withFileTypes: true });

    const directories = entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .filter((name) => !DEFAULT_IGNORED_DIRECTORIES.has(name))
        .sort((a, b) => a.localeCompare(b));

    const files = entries
        .filter((entry) => entry.isFile())
        .map((entry) => entry.name)
        .sort((a, b) => a.localeCompare(b));

    return {
        directories,
        files
    };
}

export async function readTextFile(filePath: string): Promise<string | null> {
    try {
        return await readFile(filePath, "utf-8");
    } catch {
        return null;
    }
}

export async function findFilesByPatterns(
    rootPath: string,
    patterns: string[]
): Promise<string[]> {
    const matches = await fg(patterns, {
        cwd: rootPath,
        onlyFiles: true,
        dot: false,
        ignore: [
            "**/node_modules/**",
            "**/build/**",
            "**/dist/**",
            "**/coverage/**",
            "**/.git/**"
        ]
    });

    return matches.sort((a, b) => a.localeCompare(b));
}
