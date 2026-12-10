import { integrationProject, unitProject } from "@org/dx/vitest";
import { defineConfig } from "vitest/config";

export default defineConfig({
	test: { projects: [unitProject, integrationProject] },
});
