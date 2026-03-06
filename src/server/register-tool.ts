import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { scanRepository } from "../application/use-cases/scan-repository.js";
import { summarizeArchitecture } from "../application/use-cases/summarize-architecture.js";
import { findModules } from "../application/use-cases/find-modules.js";
import { listApiEndpoints } from "../application/use-cases/list-api-endpoints.js";

export function registerTools(server: McpServer): void {
    server.registerTool(
        "scan_repository",
        {
            description: "Scan a local repository and return a high-level structural summary.",
            inputSchema: {
                rootPath: z.string().min(1).describe("Absolute or relative path to the repository root")
            }
        },
        async ({ rootPath }) => {
            try {
                const summary = await scanRepository(rootPath);

                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify(summary, null, 2)
                        }
                    ]
                };
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : "Unknown error while scanning repository";

                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify({ error: true, message }, null, 2)
                        }
                    ]
                };
            }
        }
    );

    server.registerTool(
        "summarize_architecture",
        {
            description: "Analyze a local repository and produce an architectural summary.",
            inputSchema: {
                rootPath: z.string().min(1).describe("Absolute or relative path to the repository root")
            }
        },
        async ({ rootPath }) => {
            try {
                const summary = await summarizeArchitecture(rootPath);

                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify(summary, null, 2)
                        }
                    ]
                };
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : "Unknown error while summarizing architecture";

                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify({ error: true, message }, null, 2)
                        }
                    ]
                };
            }
        }
    );

    server.registerTool(
        "find_modules",
        {
            description: "Detect module roots and major organizational units in a local repository.",
            inputSchema: {
                rootPath: z.string().min(1).describe("Absolute or relative path to the repository root")
            }
        },
        async ({ rootPath }) => {
            try {
                const result = await findModules(rootPath);

                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify(result, null, 2)
                        }
                    ]
                };
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : "Unknown error while finding modules";

                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify({ error: true, message }, null, 2)
                        }
                    ]
                };
            }
        }
    );

    server.registerTool(
        "list_api_endpoints",
        {
            description: "Detect HTTP API endpoints in a local repository using framework heuristics.",
            inputSchema: {
                rootPath: z.string().min(1).describe("Absolute or relative path to the repository root")
            }
        },
        async ({ rootPath }) => {
            try {
                const result = await listApiEndpoints(rootPath);

                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify(result, null, 2)
                        }
                    ]
                };
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : "Unknown error while listing API endpoints";

                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify({ error: true, message }, null, 2)
                        }
                    ]
                };
            }
        }
    );
}
