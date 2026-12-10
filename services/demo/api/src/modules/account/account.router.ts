import { implement } from "@orpc/server";
import { contract } from "demo-contract/contract";
import { accountRepo } from "demo-dal";
import type { AppContext } from "#plugins/context.js";

export const accountRouter = async (_app?: unknown) => {
	const os = implement(contract).$context<AppContext>();
	return os.router({
		account: {
			get: os.account.get.handler(async ({ input, context }) => {
				return (await accountRepo(context.db).get(input.id)) ?? null;
			}),
		},
	});
};
