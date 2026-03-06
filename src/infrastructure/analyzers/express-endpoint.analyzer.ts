import { ApiEndpoint } from "../../domain/models/api-endpoint.js";

const EXPRESS_METHODS = [
    "get",
    "post",
    "put",
    "patch",
    "delete",
    "options",
    "head",
    "all"
] as const;

type ExpressMethod = (typeof EXPRESS_METHODS)[number];

export function extractExpressEndpoints(
    fileContent: string,
    sourceFile: string
): ApiEndpoint[] {
    const endpoints: ApiEndpoint[] = [];
    const routerPrefixes = extractRouterPrefixes(fileContent);

    for (const method of EXPRESS_METHODS) {
        const regex = new RegExp(
            [
                `(?:router|app)\\.${method}\\s*\\(`,
                `\\s*(['"\`])([^'"\`]+)\\1`,
                `\\s*,\\s*`,
                `(?:`,
                `([a-zA-Z0-9_]+)`,
                `|`,
                `(?:async\\s*)?\\([^)]*\\)\\s*=>`,
                `|`,
                `function\\s*\\([^)]*\\)`,
                `)`
            ].join(""),
            "g"
        );

        let match: RegExpExecArray | null;

        while ((match = regex.exec(fileContent)) !== null) {
            const rawPath = match[2] ?? "/";
            const handlerName = match[3] ?? null;

            const basePaths =
                fileContent.slice(Math.max(0, match.index - 120), match.index).includes("router.")
                    ? routerPrefixes
                    : ["/"];

            for (const basePath of basePaths) {
                endpoints.push({
                    framework: "express",
                    method: method.toUpperCase() as Uppercase<ExpressMethod>,
                    path: normalizeJoinedPath(basePath, rawPath),
                    sourceFile,
                    handlerName,
                    routerName: basePath !== "/" ? "router" : "app"
                });
            }
        }
    }

    return endpoints;
}

function extractRouterPrefixes(fileContent: string): string[] {
    const prefixes: string[] = [];

    const regex =
        /app\.use\(\s*(['"`])([^'"`]+)\1\s*,\s*([a-zA-Z0-9_]+)?\s*router\s*\)/g;

    let match: RegExpExecArray | null;
    while ((match = regex.exec(fileContent)) !== null) {
        prefixes.push(normalizeExpressPath(match[2] ?? "/"));
    }

    if (prefixes.length === 0) {
        return ["/"];
    }

    return Array.from(new Set(prefixes));
}

function normalizeExpressPath(path: string): string {
    if (!path.trim()) return "/";
    return path.startsWith("/") ? path : `/${path}`;
}

function normalizeJoinedPath(...parts: string[]): string {
    const cleaned = parts
        .map((value) => value.trim())
        .filter((value) => value && value !== "/")
        .map((value) => value.replace(/^\/+|\/+$/g, ""));

    if (cleaned.length === 0) {
        return "/";
    }

    return `/${cleaned.join("/")}`.replace(/\/{2,}/g, "/");
}
