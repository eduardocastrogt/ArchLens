import { ApiEndpoint } from "../../domain/models/api-endpoint.js";

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD", "ALL"] as const;

type HttpMethod = (typeof HTTP_METHODS)[number];

export function extractNestJsEndpoints(
    fileContent: string,
    sourceFile: string
): ApiEndpoint[] {
    const endpoints: ApiEndpoint[] = [];

    if (!fileContent.includes("@Controller")) {
        return endpoints;
    }

    const controllerBlocks = extractNestControllerBlocks(fileContent);

    for (const block of controllerBlocks) {
        for (const method of HTTP_METHODS) {
            const regex = new RegExp(
                [
                    `(?:@[A-Za-z0-9_]+\\([^)]*\\)\\s*)*`,
                    `@${method}\\(([^)]*)\\)\\s*`,
                    `(?:@[A-Za-z0-9_]+\\([^)]*\\)\\s*)*`,
                    `(?:public\\s+|private\\s+|protected\\s+)?`,
                    `(?:async\\s+)?`,
                    `([a-zA-Z0-9_]+)\\s*\\(`
                ].join(""),
                "g"
            );

            let match: RegExpExecArray | null;

            while ((match = regex.exec(block.body)) !== null) {
                const methodRawPath = match[1] ?? "";
                const handlerName = match[2] ?? null;
                const methodPath = extractDecoratorPath(methodRawPath);

                endpoints.push({
                    framework: "nestjs",
                    method,
                    path: normalizeJoinedPath(block.controllerPath, methodPath),
                    sourceFile,
                    handlerName,
                    controllerName: block.className
                });
            }
        }
    }

    return endpoints;
}

function extractNestControllerBlocks(fileContent: string): Array<{
    controllerPath: string;
    className: string | null;
    body: string;
}> {
    const blocks: Array<{
        controllerPath: string;
        className: string | null;
        body: string;
    }> = [];

    const regex =
        /@Controller\(([\s\S]*?)\)\s*(?:@[A-Za-z0-9_]+(?:\([\s\S]*?\))?\s*)*export\s+class\s+([A-Za-z0-9_]+)\s*{([\s\S]*?)^}/gm;

    let match: RegExpExecArray | null;

    while ((match = regex.exec(fileContent)) !== null) {
        const controllerRaw = match[1] ?? "";
        const className = match[2] ?? null;
        const body = match[3] ?? "";

        blocks.push({
            controllerPath: extractControllerPath(controllerRaw),
            className,
            body
        });
    }

    return blocks;
}

function extractControllerPath(raw: string): string {
    const trimmed = raw.trim();

    if (!trimmed) return "/";

    const direct = extractQuotedValue(trimmed);
    if (direct) return direct;

    const pathMatch = trimmed.match(/path\s*:\s*['"`]([^'"`]+)['"`]/);
    if (pathMatch) {
        return pathMatch[1];
    }

    return "/";
}

function extractDecoratorPath(raw: string): string {
    const trimmed = raw.trim();

    if (!trimmed) return "/";

    const direct = extractQuotedValue(trimmed);
    if (direct) return direct;

    const pathMatch = trimmed.match(/path\s*:\s*['"`]([^'"`]+)['"`]/);
    if (pathMatch) {
        return pathMatch[1];
    }

    return "/";
}

function extractQuotedValue(raw: string): string | null {
    const match = raw.match(/['"`]([^'"`]+)['"`]/);
    return match?.[1] ?? null;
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
