import { contract as accountContract } from "./account.js";

// One spread per route group.
export const contract = {
	...accountContract,
};

export type ContractType = typeof contract;

export { accountContract };
