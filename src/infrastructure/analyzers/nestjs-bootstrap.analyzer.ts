import path from "node:path";
import { Project, SourceFile, SyntaxKind } from "ts-morph";

export interface NestBootstrapMetadata {
    globalPrefix: string | null;
    versioningStrategy: "uri" | "header" | "media-type" | "neutral" | "unknown" | null;
}

export async function extractNestBootstrapMetadata(
    rootPath: string,
    filePaths: string[]
): Promise<NestBootstrapMetadata> {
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

    let globalPrefix: string | null = null;
    let versioningStrategy: NestBootstrapMetadata["versioningStrategy"] = null;

    for (const sourceFile of project.getSourceFiles()) {
        if (!looksLikeNestBootstrap(sourceFile)) continue;

        globalPrefix ??= extractGlobalPrefix(sourceFile);
        versioningStrategy ??= extractVersioningStrategy(sourceFile);

        if (globalPrefix && versioningStrategy) {
            break;
        }
    }

    return {
        globalPrefix,
        versioningStrategy
    };
}

function looksLikeNestBootstrap(sourceFile: SourceFile): boolean {
    const text = sourceFile.getFullText();
    return text.includes("NestFactory") || text.includes("create(AppModule");
}

function extractGlobalPrefix(sourceFile: SourceFile): string | null {
    for (const descendant of sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)) {
        const expression = descendant.getExpression().getText();

        if (!expression.endsWith(".setGlobalPrefix")) {
            continue;
        }

        const firstArg = descendant.getArguments()[0];
        if (!firstArg) continue;

        if (
            firstArg.getKind() === SyntaxKind.StringLiteral ||
            firstArg.getKind() === SyntaxKind.NoSubstitutionTemplateLiteral
        ) {
            return stripQuotes(firstArg.getText());
        }
    }

    return null;
}

function extractVersioningStrategy(
    sourceFile: SourceFile
): "uri" | "header" | "media-type" | "neutral" | "unknown" | null {
    for (const descendant of sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)) {
        const expression = descendant.getExpression().getText();

        if (!expression.endsWith(".enableVersioning")) {
            continue;
        }

        const firstArg = descendant.getArguments()[0];
        if (!firstArg) return "unknown";

        const text = firstArg.getText();

        if (text.includes("VersioningType.URI")) return "uri";
        if (text.includes("VersioningType.HEADER")) return "header";
        if (text.includes("VersioningType.MEDIA_TYPE")) return "media-type";

        return "unknown";
    }

    return null;
}

function stripQuotes(value: string): string {
    return value.replace(/^['"`]|['"`]$/g, "");
}
