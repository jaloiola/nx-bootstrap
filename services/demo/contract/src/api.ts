import { createORPCClient, onError } from "@orpc/client";
import type { ContractRouterClient } from "@orpc/contract";
import type { JsonifiedClient } from "@orpc/openapi-client";
import { OpenAPILink } from "@orpc/openapi-client/fetch";

import { type ContractType, contract } from "./contract.js";

export type ApiClientType = JsonifiedClient<ContractRouterClient<ContractType>>;

export function createApiClient({ url }: { url: string }): ApiClientType {
	const link = new OpenAPILink(contract, {
		url,
		fetch: (request, init) =>
			globalThis.fetch(request, {
				...init,
				credentials: "include",
			}),
		interceptors: [
			onError((error) => {
				console.error(error);
			}),
		],
	});

	return createORPCClient(link);
}
