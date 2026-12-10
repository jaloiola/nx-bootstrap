import { createORPCClient, onError } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { ContractRouterClient } from "@orpc/contract";

import type { contract } from "./contract.js";

export function createRpcClient({
	url,
	authToken,
}: {
	url: string;
	authToken?: string;
}): ContractRouterClient<typeof contract> {
	const link = new RPCLink({
		url,
		headers: () => {
			if (authToken === undefined) {
				return {};
			}
			return { authorization: `Bearer ${authToken}` };
		},
		interceptors: [
			onError((error) => {
				console.error(error);
			}),
		],
	});
	return createORPCClient(link);
}
