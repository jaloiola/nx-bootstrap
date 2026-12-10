/** A row a caller asked for by identity does not exist. */
export class RowNotFoundError extends Error {
	readonly table: string;
	readonly criteria: string;

	constructor(table: string, criteria: string) {
		super(`${table} not found: ${criteria}`);
		this.name = "RowNotFoundError";
		this.table = table;
		this.criteria = criteria;
	}
}
