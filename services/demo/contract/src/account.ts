import { os } from "@orpc/server";
import * as z from "zod";

const accountView = z.object({ id: z.string(), name: z.string() });

export const get = os
	.route({
		method: "GET",
		path: "/accounts/{id}",
		summary: "Get an account by id",
		tags: ["Account"],
	})
	.input(z.object({ id: z.string() }))
	.output(accountView.nullable());

export const contract = {
	account: {
		get,
	},
};
