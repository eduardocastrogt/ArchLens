type PackageJson = {
    name?: string;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    packageManager?: string;
};

export function detectFrameworksFromPackageJson(pkg: PackageJson | null) {
    if (!pkg) return [];

    const allDeps = {
        ...(pkg.dependencies ?? {}),
        ...(pkg.devDependencies ?? {})
    };

    const frameworks: Array<{
        name: string;
        confidence: "high" | "medium" | "low";
        reason: string;
    }> = [];

    const pushIfExists = (
        depName: string,
        frameworkName: string,
        confidence: "high" | "medium" | "low" = "high"
    ) => {
        if (allDeps[depName]) {
            frameworks.push({
                name: frameworkName,
                confidence,
                reason: `Dependency detected: ${depName}`
            });
        }
    };

    pushIfExists("@nestjs/core", "NestJS");
    pushIfExists("express", "Express");
    pushIfExists("fastify", "Fastify");
    pushIfExists("koa", "Koa");
    pushIfExists("hono", "Hono");
    pushIfExists("next", "Next.js");
    pushIfExists("react", "React");
    pushIfExists("vue", "Vue");
    pushIfExists("typeorm", "TypeORM", "medium");
    pushIfExists("prisma", "Prisma", "medium");
    pushIfExists("mongoose", "Mongoose", "medium");

    return frameworks;
}

export function inferLanguagesFromPackageJson(): string[] {
    return ["TypeScript/JavaScript"];
}
