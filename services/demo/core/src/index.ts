export type Account = { id: string; name: string };

export interface AccountRepo {
	get(id: string): Promise<Account | undefined>;
}
