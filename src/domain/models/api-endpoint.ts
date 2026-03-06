export interface ApiEndpoint {
    controllerName?: string | null;
    framework: "nestjs" | "express";
    globalPrefix?: string | null;
    handlerName: string | null;
    isVersionNeutral?: boolean;
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS" | "HEAD" | "ALL";
    path: string;
    routerName?: string | null;
    sourceFile: string;
    version?: string | null;
    versioningStrategy?: "uri" | "header" | "media-type" | "neutral" | "unknown" | null;
    versions?: string[];
}

export interface ApiEndpointDiscoveryResult {
    endpoints: ApiEndpoint[];
    projectName: string;
    risks: string[];
    summary: string[];
}
