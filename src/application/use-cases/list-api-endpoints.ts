import path from "node:path";
import {
    ApiEndpoint,
    ApiEndpointDiscoveryResult
} from "../../domain/models/api-endpoint.js";
import {
    findFilesByPatterns,
    pathExists,
    readJsonFile,
    readTextFile
} from "../../infrastructure/filesystem/repo-reader.js";
import { extractExpressEndpoints } from "../../infrastructure/analyzers/express-endpoint.analyzer.js";
import { extractNestBootstrapMetadata } from "../../infrastructure/analyzers/nestjs-bootstrap.analyzer.js";
import { extractNestJsEndpointsWithAst } from "../../infrastructure/analyzers/nestjs-endpoint-ast.analyzer.js";

type PackageJson = {
    name?: string;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
};

export async function listApiEndpoints(rootPath: string): Promise<ApiEndpointDiscoveryResult> {
    const normalizedRoot = path.resolve(rootPath);

    const exists = await pathExists(normalizedRoot);
    if (!exists) {
        throw new Error(`The provided path does not exist: ${normalizedRoot}`);
    }

    const packageJsonPath = path.join(normalizedRoot, "package.json");
    const packageJson = await readJsonFile<PackageJson>(packageJsonPath);

    const files = await findFilesByPatterns(normalizedRoot, [
        "src/**/*.ts",
        "*.ts"
    ]);

    const endpoints: ApiEndpoint[] = [];

    const nestBootstrapMetadata = await extractNestBootstrapMetadata(normalizedRoot, files);

    endpoints.push(
        ...(await extractNestJsEndpointsWithAst(normalizedRoot, files, {
            globalPrefix: nestBootstrapMetadata.globalPrefix,
            versioningStrategy: nestBootstrapMetadata.versioningStrategy
        }))
    );

    for (const relativeFile of files) {
        const absoluteFile = path.join(normalizedRoot, relativeFile);
        const content = await readTextFile(absoluteFile);

        if (!content) continue;

        endpoints.push(...extractExpressEndpoints(content, relativeFile));
    }

    const deduplicatedEndpoints = deduplicateEndpoints(endpoints);
    const summary: string[] = [];
    const risks: string[] = [];

    summary.push(`${deduplicatedEndpoints.length} endpoints detected.`);

    const nestCount = deduplicatedEndpoints.filter((item) => item.framework === "nestjs").length;
    const expressCount = deduplicatedEndpoints.filter((item) => item.framework === "express").length;
    const neutralCount = deduplicatedEndpoints.filter(
        (item) => item.framework === "nestjs" && item.isVersionNeutral
    ).length;
    const multiVersionCount = deduplicatedEndpoints.filter(
        (item) => item.framework === "nestjs" && (item.versions?.length ?? 0) > 1
    ).length;

    if (nestCount > 0) {
        summary.push(`${nestCount} NestJS endpoint(s) detected via AST analysis.`);
    }

    if (expressCount > 0) {
        summary.push(`${expressCount} Express endpoint(s) detected.`);
    }

    if (neutralCount > 0) {
        summary.push(`${neutralCount} NestJS endpoint(s) marked as VERSION_NEUTRAL.`);
    }

    if (multiVersionCount > 0) {
        summary.push(`${multiVersionCount} NestJS endpoint instance(s) came from version arrays.`);
    }

    if (nestBootstrapMetadata.globalPrefix) {
        summary.push(
            `Nest global prefix detected: /${nestBootstrapMetadata.globalPrefix.replace(/^\/+/, "")}`
        );
    }

    if (nestBootstrapMetadata.versioningStrategy) {
        summary.push(`Nest versioning strategy detected: ${nestBootstrapMetadata.versioningStrategy}.`);
    }

    const dependencies = {
        ...(packageJson?.dependencies ?? {}),
        ...(packageJson?.devDependencies ?? {})
    };

    if (dependencies["@nestjs/core"] && nestCount === 0) {
        risks.push("NestJS dependency detected, but no NestJS endpoints were found.");
    }

    if (dependencies["express"] && expressCount === 0) {
        risks.push("Express dependency detected, but no Express endpoints were found with current heuristics.");
    }

    if (deduplicatedEndpoints.length === 0) {
        risks.push("No API endpoints were detected with the current analyzers.");
    }

    return {
        projectName: packageJson?.name ?? path.basename(normalizedRoot),
        endpoints: deduplicatedEndpoints,
        summary,
        risks
    };
}

function deduplicateEndpoints(endpoints: ApiEndpoint[]): ApiEndpoint[] {
    const map = new Map<string, ApiEndpoint>();

    for (const endpoint of endpoints) {
        const key = [
            endpoint.framework,
            endpoint.method,
            endpoint.path,
            endpoint.sourceFile,
            endpoint.handlerName ?? "",
            endpoint.controllerName ?? "",
            endpoint.routerName ?? "",
            endpoint.globalPrefix ?? "",
            endpoint.version ?? "",
            (endpoint.versions ?? []).join(","),
            endpoint.isVersionNeutral ? "neutral" : "",
            endpoint.versioningStrategy ?? ""
        ].join("::");

        if (!map.has(key)) {
            map.set(key, endpoint);
        }
    }

    return Array.from(map.values()).sort((a, b) => {
        const byFile = a.sourceFile.localeCompare(b.sourceFile);
        if (byFile !== 0) return byFile;

        const byPath = a.path.localeCompare(b.path);
        if (byPath !== 0) return byPath;

        const byMethod = a.method.localeCompare(b.method);
        if (byMethod !== 0) return byMethod;

        return (a.version ?? "").localeCompare(b.version ?? "");
    });
}
