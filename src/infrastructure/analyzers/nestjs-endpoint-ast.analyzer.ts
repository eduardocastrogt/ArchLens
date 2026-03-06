import path from "node:path";
import {
    Decorator,
    MethodDeclaration,
    Project,
    SourceFile,
    SyntaxKind
} from "ts-morph";
import { ApiEndpoint } from "../../domain/models/api-endpoint.js";

const HTTP_METHOD_DECORATORS = [
    "Get",
    "Post",
    "Put",
    "Patch",
    "Delete",
    "Options",
    "Head",
    "All"
] as const;

type NestVersioningStrategy = "uri" | "header" | "media-type" | "neutral" | "unknown" | null;

interface NestVersionInfo {
    version: string | null;
    versions: string[];
    isNeutral: boolean;
}

export interface NestAstExtractionOptions {
    globalPrefix?: string | null;
    versioningStrategy?: NestVersioningStrategy;
}

export async function extractNestJsEndpointsWithAst(
    rootPath: string,
    filePaths: string[],
    options: NestAstExtractionOptions = {}
): Promise<ApiEndpoint[]> {
    const project = new Project({
        skipAddingFilesFromTsConfig: true,
        compilerOptions: {
            allowJs: false
        }
    });

    for (const relativeFilePath of filePaths) {
        const absolutePath = path.join(rootPath, relativeFilePath);
        project.addSourceFileAtPathIfExists(absolutePath);
    }

    const endpoints: ApiEndpoint[] = [];

    for (const sourceFile of project.getSourceFiles()) {
        endpoints.push(...extractEndpointsFromSourceFile(sourceFile, rootPath, options));
    }

    return endpoints;
}

function extractEndpointsFromSourceFile(
    sourceFile: SourceFile,
    rootPath: string,
    options: NestAstExtractionOptions
): ApiEndpoint[] {
    const endpoints: ApiEndpoint[] = [];

    for (const classDeclaration of sourceFile.getClasses()) {
        const controllerDecorator = classDeclaration.getDecorator("Controller");
        if (!controllerDecorator) continue;

        const controllerPath = extractNestPathFromDecorator(controllerDecorator);
        const controllerVersionInfo = resolveVersionInfo(
            extractNestVersionInfoFromDecorator(controllerDecorator),
            extractVersionInfoFromVersionDecorator(classDeclaration.getDecorator("Version"))
        );

        const controllerName = classDeclaration.getName() ?? null;

        for (const method of classDeclaration.getMethods()) {
            endpoints.push(
                ...extractEndpointsFromMethod(
                    method,
                    controllerPath,
                    controllerVersionInfo,
                    controllerName,
                    sourceFile,
                    rootPath,
                    options
                )
            );
        }
    }

    return endpoints;
}

function extractEndpointsFromMethod(
    method: MethodDeclaration,
    controllerPath: string,
    controllerVersionInfo: NestVersionInfo,
    controllerName: string | null,
    sourceFile: SourceFile,
    rootPath: string,
    options: NestAstExtractionOptions
): ApiEndpoint[] {
    for (const decoratorName of HTTP_METHOD_DECORATORS) {
        const decorator = method.getDecorator(decoratorName);
        if (!decorator) continue;

        const methodPath = extractNestPathFromDecorator(decorator);
        const methodVersionInfo = resolveVersionInfo(
            extractNestVersionInfoFromDecorator(decorator),
            extractVersionInfoFromVersionDecorator(method.getDecorator("Version"))
        );

        const effectiveVersionInfo =
            hasMeaningfulVersionInfo(methodVersionInfo) ? methodVersionInfo : controllerVersionInfo;

        const handlerName = method.getName();
        const relativeSourceFile = normalizeRelativePath(
            path.relative(rootPath, sourceFile.getFilePath())
        );

        const expandedVersions = expandVersions(effectiveVersionInfo);

        return expandedVersions.map((expandedVersion) => {
            const isNeutral = expandedVersion === null && effectiveVersionInfo.isNeutral;

            return {
                framework: "nestjs",
                method: decoratorName.toUpperCase() as ApiEndpoint["method"],
                path: buildEffectiveNestPath({
                    globalPrefix: options.globalPrefix ?? null,
                    version: expandedVersion,
                    isVersionNeutral: isNeutral,
                    versioningStrategy: options.versioningStrategy ?? null,
                    controllerPath,
                    methodPath
                }),
                sourceFile: relativeSourceFile,
                handlerName,
                controllerName,
                globalPrefix: options.globalPrefix ?? null,
                version: expandedVersion,
                versions: effectiveVersionInfo.versions.length > 0 ? effectiveVersionInfo.versions : undefined,
                isVersionNeutral: isNeutral,
                versioningStrategy: isNeutral ? "neutral" : (options.versioningStrategy ?? null)
            };
        });
    }

    return [];
}

function extractNestPathFromDecorator(decorator: Decorator): string {
    const args = decorator.getArguments();

    if (args.length === 0) {
        return "/";
    }

    const firstArg = args[0];
    if (!firstArg) {
        return "/";
    }

    if (
        firstArg.getKind() === SyntaxKind.StringLiteral ||
        firstArg.getKind() === SyntaxKind.NoSubstitutionTemplateLiteral
    ) {
        return stripQuotes(firstArg.getText()) || "/";
    }

    if (firstArg.getKind() === SyntaxKind.ObjectLiteralExpression) {
        const pathValue = extractPropertyFromObjectLiteral(firstArg.getText(), "path");
        return pathValue || "/";
    }

    return "/";
}

function extractNestVersionInfoFromDecorator(decorator: Decorator): NestVersionInfo {
    const args = decorator.getArguments();

    if (args.length === 0) {
        return createEmptyVersionInfo();
    }

    const firstArg = args[0];
    if (!firstArg) {
        return createEmptyVersionInfo();
    }

    if (firstArg.getKind() === SyntaxKind.ObjectLiteralExpression) {
        const objectLiteralText = firstArg.getText();

        const versions = extractVersionValuesFromObjectLiteral(objectLiteralText);
        const neutralByProperty = /version\s*:\s*VERSION_NEUTRAL/.test(objectLiteralText);

        if (neutralByProperty) {
            return {
                version: null,
                versions: [],
                isNeutral: true
            };
        }

        if (versions.length > 0) {
            return {
                version: versions[0] ?? null,
                versions,
                isNeutral: false
            };
        }
    }

    return createEmptyVersionInfo();
}

function extractVersionInfoFromVersionDecorator(
    decorator: Decorator | undefined
): NestVersionInfo {
    if (!decorator) return createEmptyVersionInfo();

    const firstArg = decorator.getArguments()[0];
    if (!firstArg) return createEmptyVersionInfo();

    const rawText = firstArg.getText().trim();

    if (rawText === "VERSION_NEUTRAL") {
        return {
            version: null,
            versions: [],
            isNeutral: true
        };
    }

    if (firstArg.getKind() === SyntaxKind.ArrayLiteralExpression) {
        const versions = firstArg
            .asKindOrThrow(SyntaxKind.ArrayLiteralExpression)
            .getElements()
            .map((element) => {
                const text = element.getText().trim();

                if (
                    element.getKind() === SyntaxKind.StringLiteral ||
                    element.getKind() === SyntaxKind.NoSubstitutionTemplateLiteral ||
                    element.getKind() === SyntaxKind.NumericLiteral
                ) {
                    return stripQuotes(text);
                }

                return null;
            })
            .filter((value): value is string => Boolean(value));

        if (versions.length > 0) {
            return {
                version: versions[0] ?? null,
                versions,
                isNeutral: false
            };
        }
    }

    if (
        firstArg.getKind() === SyntaxKind.StringLiteral ||
        firstArg.getKind() === SyntaxKind.NoSubstitutionTemplateLiteral ||
        firstArg.getKind() === SyntaxKind.NumericLiteral
    ) {
        return {
            version: stripQuotes(firstArg.getText()),
            versions: [stripQuotes(firstArg.getText())],
            isNeutral: false
        };
    }

    return createEmptyVersionInfo();
}

function resolveVersionInfo(...candidates: NestVersionInfo[]): NestVersionInfo {
    for (const candidate of candidates) {
        if (candidate.isNeutral) {
            return candidate;
        }

        if (candidate.versions.length > 0) {
            return candidate;
        }

        if (candidate.version !== null) {
            return candidate;
        }
    }

    return createEmptyVersionInfo();
}

function hasMeaningfulVersionInfo(info: NestVersionInfo): boolean {
    return info.isNeutral || info.version !== null || info.versions.length > 0;
}

function createEmptyVersionInfo(): NestVersionInfo {
    return {
        version: null,
        versions: [],
        isNeutral: false
    };
}

function extractPropertyFromObjectLiteral(
    objectLiteralText: string,
    propertyName: string
): string | null {
    const pattern = new RegExp(`${propertyName}\\s*:\\s*['"\`]([^'"\`]+)['"\`]`);
    const match = objectLiteralText.match(pattern);
    return match?.[1] ?? null;
}

function extractVersionValuesFromObjectLiteral(objectLiteralText: string): string[] {
    const arrayPattern = /version\s*:\s*\[([^\]]+)\]/;
    const arrayMatch = objectLiteralText.match(arrayPattern);

    if (arrayMatch?.[1]) {
        return arrayMatch[1]
            .split(",")
            .map((value) => stripQuotes(value.trim()))
            .filter(Boolean);
    }

    const singlePattern = /version\s*:\s*['"`]([^'"`]+)['"`]/;
    const singleMatch = objectLiteralText.match(singlePattern);

    if (singleMatch?.[1]) {
        return [singleMatch[1]];
    }

    return [];
}

function expandVersions(info: NestVersionInfo): Array<string | null> {
    if (info.isNeutral) {
        return [null];
    }

    if (info.versions.length > 0) {
        return info.versions;
    }

    if (info.version !== null) {
        return [info.version];
    }

    return [null];
}

function buildEffectiveNestPath(input: {
    globalPrefix: string | null;
    version: string | null;
    isVersionNeutral: boolean;
    versioningStrategy: NestVersioningStrategy;
    controllerPath: string;
    methodPath: string;
}): string {
    const parts: string[] = [];

    if (input.globalPrefix) {
        parts.push(input.globalPrefix);
    }

    if (
        input.version &&
        !input.isVersionNeutral &&
        input.versioningStrategy === "uri"
    ) {
        const normalizedVersion = input.version.startsWith("v")
            ? input.version
            : `v${input.version}`;

        parts.push(normalizedVersion);
    }

    if (input.controllerPath && input.controllerPath !== "/") {
        parts.push(input.controllerPath);
    }

    if (input.methodPath && input.methodPath !== "/") {
        parts.push(input.methodPath);
    }

    return normalizeJoinedPath(...parts);
}

function stripQuotes(value: string): string {
    return value.replace(/^['"`]|['"`]$/g, "");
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

function normalizeRelativePath(filePath: string): string {
    return filePath.split(path.sep).join("/");
}
