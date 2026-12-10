import { RowNotFoundError } from "@org/dal";
import { ORPCError, os } from "@orpc/server";

/** Turns a repository's "no such row" into a 404 once, for every route. */
export const mapNotFound = os.middleware(async ({ next }) => {
	try {
		return await next();
	} catch (err) {
		if (err instanceof RowNotFoundError) {
			throw new ORPCError("NOT_FOUND", { message: err.message });
		}
		throw err;
	}
});
