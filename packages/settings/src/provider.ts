import * as z from "zod";

type Shape = z.ZodObject;

export interface ProviderVariant {
	schema: Shape;
	/** Camel env prefix, e.g. `alpha` → `ALPHA_APP_ID` for field `appId`. */
	envPrefix: string;
}

export type ProviderVariants = Record<string, ProviderVariant>;

export interface ProviderOptions<
	Key extends string,
	Nest extends string,
	Variants extends ProviderVariants,
> {
	/** Discriminant field on the settings object / env (e.g. `storeProvider`). */
	key: Key;
	/** Nested object that holds the active provider config (e.g. `store`). */
	nest: Nest;
	/** Map of provider id → schema + env prefix. */
	variants: Variants;
}

type ProviderBranch<
	Key extends string,
	Nest extends string,
	Variants extends ProviderVariants,
	Id extends keyof Variants & string,
> = { [K in Key]: Id } & {
	[N in Nest]: z.infer<Variants[Id]["schema"]>;
};

export type ProviderSettings<
	Key extends string,
	Nest extends string,
	Variants extends ProviderVariants,
> = {
	[Id in keyof Variants & string]: ProviderBranch<Key, Nest, Variants, Id>;
}[keyof Variants & string];

function prefixField(prefix: string, field: string): string {
	const head = field.charAt(0).toUpperCase();
	const rest = field.slice(1);
	return `${prefix}${head}${rest}`;
}

function prefixedOptionalShape(
	variants: ProviderVariants,
): Record<string, z.ZodType> {
	const out: Record<string, z.ZodType> = {};
	for (const variant of Object.values(variants)) {
		for (const field of Object.keys(variant.schema.shape)) {
			const value = variant.schema.shape[field] as z.ZodType;
			out[prefixField(variant.envPrefix, field)] = value.optional();
		}
	}
	return out;
}

function reshapeWire<
	Key extends string,
	Nest extends string,
	Variants extends ProviderVariants,
>(
	raw: Record<string, unknown>,
	provider: ProviderOptions<Key, Nest, Variants>,
): Record<string, unknown> {
	const id = raw[provider.key];
	if (typeof id !== "string") {
		throw new Error(`provider: missing discriminant ${provider.key}`);
	}

	const variant = provider.variants[id];
	if (variant === undefined) {
		throw new Error(`provider: unknown ${provider.key}=${id}`);
	}

	const nestValue: Record<string, unknown> = {};
	for (const field of Object.keys(variant.schema.shape)) {
		nestValue[field] = raw[prefixField(variant.envPrefix, field)];
	}

	const out: Record<string, unknown> = { ...raw };
	for (const entry of Object.values(provider.variants)) {
		for (const field of Object.keys(entry.schema.shape)) {
			delete out[prefixField(entry.envPrefix, field)];
		}
	}
	out[provider.nest] = nestValue;
	return out;
}

/**
 * Build a flat wire ZodObject (for zod-config key matching) and the public
 * settings schema for a provider flip.
 *
 * Env uses normal vendor prefixes (not nested `__`):
 *   STORE_PROVIDER=alpha
 *   ALPHA_APP_ID=...
 *   ALPHA_API_KEY=...
 *
 * Typed output nests the active config under `provider.nest`.
 */
export function providerSchemas<
	Shared extends Shape,
	Key extends string,
	Nest extends string,
	Variants extends ProviderVariants,
>(
	shared: Shared,
	provider: ProviderOptions<Key, Nest, Variants>,
): {
	wire: Shape;
	parse: (
		raw: Record<string, unknown>,
	) => z.infer<Shared> & ProviderSettings<Key, Nest, Variants>;
} {
	const ids = Object.keys(provider.variants);
	if (ids.length < 2) {
		throw new Error("providerSchemas: need at least two variants");
	}

	const wire = shared.extend({
		[provider.key]: z.enum(ids as [string, ...string[]]),
		...prefixedOptionalShape(provider.variants),
	});

	const branches: Shape[] = [];
	for (const id of ids) {
		branches.push(
			shared.extend({
				[provider.key]: z.literal(id),
				[provider.nest]: provider.variants[id].schema,
			}),
		);
	}

	const first = branches[0];
	const second = branches[1];
	if (first === undefined || second === undefined) {
		throw new Error("providerSchemas: need at least two variants");
	}

	const settings = z.union([first, second, ...branches.slice(2)]);

	function parse(
		raw: Record<string, unknown>,
	): z.infer<Shared> & ProviderSettings<Key, Nest, Variants> {
		const reshaped = reshapeWire(raw, provider);
		return settings.parse(reshaped) as z.infer<Shared> &
			ProviderSettings<Key, Nest, Variants>;
	}

	return { wire, parse };
}
