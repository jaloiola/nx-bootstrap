import nx from "@nx/eslint-plugin";
import tsParser from "typescript-eslint";

// Which layer tags a project may depend on.
const layers = {
	shared: ["shared"],
	"layer-core": ["layer-core", "shared"],
	"layer-contract": ["layer-core", "layer-contract", "shared"],
	"layer-dal": ["layer-core", "layer-dal", "shared"],
	"layer-adapter": ["layer-core", "layer-adapter", "shared"],
	"layer-service": ["layer-contract", "layer-core", "layer-dal", "layer-service", "shared"],
	"layer-client": ["layer-contract", "layer-core", "layer-client", "shared"],
};

export default [
	{ plugins: { "@nx": nx } },
	{
		files: ["**/*.ts"],
		languageOptions: { parser: tsParser.parser },
		rules: {
			"@nx/enforce-module-boundaries": [
				"error",
				{
					enforceBuildableLibDependency: true,
					// `#x` is a service's own subpath import (package.json "imports").
					allow: ["^#.*"],
					depConstraints: Object.entries(layers).map(([sourceTag, onlyDependOnLibsWithTags]) => ({
						sourceTag,
						onlyDependOnLibsWithTags,
					})),
				},
			],
		},
	},
	{ ignores: ["**/dist", "**/node_modules", ".nx"] },
];
