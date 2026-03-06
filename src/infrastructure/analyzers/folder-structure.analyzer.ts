export function inferNotesFromFolders(topLevelDirectories: string[]): string[] {
    const notes: string[] = [];

    const hasSrc = topLevelDirectories.includes("src");
    const hasApps = topLevelDirectories.includes("apps");
    const hasPackages = topLevelDirectories.includes("packages");
    const hasLibs = topLevelDirectories.includes("libs");
    const hasTest = topLevelDirectories.includes("test") || topLevelDirectories.includes("tests");

    if (hasSrc) {
        notes.push("Single-project structure detected via /src.");
    }

    if (hasApps || hasPackages || hasLibs) {
        notes.push("Workspace or monorepo-like structure detected.");
    }

    if (hasTest) {
        notes.push("Dedicated test folder detected.");
    }

    if (!hasSrc && !hasApps) {
        notes.push("Could not identify a conventional application root immediately.");
    }

    return notes;
}
