import {
	type Expression,
	type ExpressionBuilder,
	type Insertable,
	type Kysely,
	type Selectable,
	type SqlBool,
	sql,
	type Transaction,
	type Updateable,
} from "kysely";
import { RowNotFoundError } from "./errors.js";

/** One page of a cursor scan. `cursor` is absent on the last page. */
export interface Page<T> {
	items: T[];
	cursor?: string;
}

/** Tables in `DB` that have a string `id` column: the ones a repository can serve. */
export type TableWithId<DB> = {
	[K in keyof DB & string]: Selectable<DB[K]> extends { id: string }
		? K
		: never;
}[keyof DB & string];

type RowOf<DB, T extends keyof DB> = Selectable<DB[T]>;
type Column<DB, T extends keyof DB> = keyof RowOf<DB, T> & string;

/**
 * A filter written against the table's columns, e.g. `(eb) => eb("status", "=", "open")`
 * or `(eb) => eb.and([eb("a", "=", 1), eb("b", ">", 2)])`. Column names and value types
 * are checked.
 */
export type Where<DB, T extends keyof DB & string> = (
	eb: ExpressionBuilder<DB, T>,
) => Expression<SqlBool>;

/** Sort order, first entry first: `[["createdAt", "desc"], ["id"]]`. */
export type OrderBy<DB, T extends keyof DB & string> = [
	column: Column<DB, T>,
	direction?: "asc" | "desc",
][];

export interface FindOptions<DB, T extends keyof DB & string> {
	where?: Where<DB, T>;
	/** Include soft-deleted rows (no-op unless the repo has a soft-delete column). */
	withDeleted?: boolean;
}

export interface FindManyOptions<DB, T extends keyof DB & string>
	extends FindOptions<DB, T> {
	limit?: number;
	offset?: number;
	orderBy?: OrderBy<DB, T>;
}

export interface PageOptions<DB, T extends keyof DB & string>
	extends FindOptions<DB, T> {
	/** Opaque cursor from the previous page; omit for the first page. */
	cursor?: string;
	limit: number;
}

export interface RepositoryOptions<DB, T extends keyof DB & string> {
	/**
	 * A nullable timestamp column that marks a row deleted (e.g. `"deletedAt"`). When set,
	 * reads exclude deleted rows, `deleteById` stamps the column instead of removing the
	 * row, and `restoreById` clears it.
	 */
	softDelete?: Column<DB, T>;
}

export interface Repository<DB, T extends TableWithId<DB>> {
	findById(
		id: string,
		opts?: { withDeleted?: boolean },
	): Promise<RowOf<DB, T> | undefined>;
	/** Same, for callers that treat a missing row as an error. */
	findByIdOrThrow(
		id: string,
		opts?: { withDeleted?: boolean },
	): Promise<RowOf<DB, T>>;
	/** First row matching `where` (order it with findMany if it matters). */
	findOne(opts?: FindOptions<DB, T>): Promise<RowOf<DB, T> | undefined>;
	findMany(opts?: FindManyOptions<DB, T>): Promise<RowOf<DB, T>[]>;
	/** Cursor pagination ordered by `id` ascending. */
	page(opts: PageOptions<DB, T>): Promise<Page<RowOf<DB, T>>>;
	insert(values: Insertable<DB[T]>): Promise<RowOf<DB, T>>;
	insertMany(values: Insertable<DB[T]>[]): Promise<RowOf<DB, T>[]>;
	/**
	 * Insert, or update the row that collides with `target`. One statement, so two
	 * concurrent callers cannot both insert. `target` needs a unique index.
	 */
	upsert(
		values: Insertable<DB[T]>,
		opts: {
			target: Column<DB, T> | Column<DB, T>[];
			set?: Updateable<DB[T]>;
		},
	): Promise<RowOf<DB, T>>;
	updateById(
		id: string,
		patch: Updateable<DB[T]>,
	): Promise<RowOf<DB, T> | undefined>;
	/** Same, for callers that treat a missing row as an error. */
	updateByIdOrThrow(
		id: string,
		patch: Updateable<DB[T]>,
	): Promise<RowOf<DB, T>>;
	/** Hard delete, or soft delete when the repo has a soft-delete column. */
	deleteById(id: string): Promise<void>;
	/** Clear a soft delete. Throws if the repo has no soft-delete column. */
	restoreById(id: string): Promise<void>;
	count(where?: Where<DB, T>): Promise<number>;
	exists(id: string): Promise<boolean>;
	/** Run `fn` in a transaction with a repository bound to the same table. */
	withTx<R>(fn: (repo: Repository<DB, T>) => Promise<R>): Promise<R>;
}

// Kysely's builders cannot resolve a generic table name, so the db handle is loosened here
// once and every result is re-typed against Row / Insert. The public Repository stays typed.
// biome-ignore lint/suspicious/noExplicitAny: generic table erased at the builder boundary
type AnyDb = Kysely<any> | Transaction<any>;

/**
 * Generic CRUD for one table keyed on a string `id`: find / insert / update / delete /
 * count / paginate. Joins and other complex queries go through the Kysely client directly.
 */
export function createRepository<DB, T extends TableWithId<DB>>(
	db: Kysely<DB>,
	table: T,
	options: RepositoryOptions<DB, T> = {},
): Repository<DB, T> {
	return build(db as AnyDb, table, options);
}

function build<DB, T extends TableWithId<DB>>(
	db: AnyDb,
	tableName: T,
	options: RepositoryOptions<DB, T>,
): Repository<DB, T> {
	type Row = RowOf<DB, T>;
	type Patch = Updateable<DB[T]>;
	// The builders below run against an untyped db, so the table is a plain string here.
	const table: string = tableName;
	const deleted = options.softDelete;

	// biome-ignore lint/suspicious/noExplicitAny: see AnyDb
	const live = (q: any, withDeleted?: boolean, where?: Where<DB, T>) => {
		const filtered = where === undefined ? q : q.where(where);
		return withDeleted !== true && deleted !== undefined
			? filtered.where(deleted, "is", null)
			: filtered;
	};

	const repo: Repository<DB, T> = {
		async findById(id, opts) {
			const q = live(
				db.selectFrom(table).selectAll().where("id", "=", id),
				opts?.withDeleted,
			);
			return (await q.executeTakeFirst()) as Row | undefined;
		},

		async findByIdOrThrow(id, opts) {
			const row = await repo.findById(id, opts);
			if (!row) {
				throw new RowNotFoundError(table, `id=${id}`);
			}
			return row;
		},

		async findOne(opts = {}) {
			const q = live(
				db.selectFrom(table).selectAll(),
				opts.withDeleted,
				opts.where,
			);
			return (await q.limit(1).executeTakeFirst()) as Row | undefined;
		},

		async findMany(opts = {}) {
			let q = live(
				db.selectFrom(table).selectAll(),
				opts.withDeleted,
				opts.where,
			);
			for (const [column, direction] of opts.orderBy ?? [["id"]]) {
				q = q.orderBy(column, direction ?? "asc");
			}
			if (opts.limit !== undefined) {
				q = q.limit(opts.limit);
			}
			if (opts.offset !== undefined) {
				q = q.offset(opts.offset);
			}
			return (await q.execute()) as Row[];
		},

		async page(opts) {
			let q = live(
				db.selectFrom(table).selectAll(),
				opts.withDeleted,
				opts.where,
			);
			if (opts.cursor !== undefined) {
				q = q.where("id", ">", opts.cursor);
			}
			const rows = (await q
				.orderBy("id")
				.limit(opts.limit + 1)
				.execute()) as Row[];
			const items = rows.slice(0, opts.limit);
			if (rows.length <= opts.limit) {
				return { items };
			}
			const last = items[items.length - 1] as { id: unknown };
			return { items, cursor: String(last.id) };
		},

		async insert(values) {
			return (await db
				.insertInto(table)
				.values(values as never)
				.returningAll()
				.executeTakeFirstOrThrow()) as Row;
		},

		async insertMany(values) {
			if (values.length === 0) {
				return [];
			}
			return (await db
				.insertInto(table)
				.values(values as never)
				.returningAll()
				.execute()) as Row[];
		},

		async upsert(values, opts) {
			// Default to writing back everything supplied, which is what a caller
			// upserting a whole row means.
			const set = opts.set ?? (values as Patch);
			const target = Array.isArray(opts.target) ? opts.target : [opts.target];
			return (await db
				.insertInto(table)
				.values(values as never)
				.onConflict((oc) =>
					oc.columns(target as never).doUpdateSet(set as never),
				)
				.returningAll()
				.executeTakeFirstOrThrow()) as Row;
		},

		async updateById(id, patch) {
			return (await db
				.updateTable(table)
				.set(patch as never)
				.where("id", "=", id)
				.returningAll()
				.executeTakeFirst()) as Row | undefined;
		},

		async updateByIdOrThrow(id, patch) {
			const row = await repo.updateById(id, patch);
			if (!row) {
				throw new RowNotFoundError(table, `id=${id}`);
			}
			return row;
		},

		async deleteById(id) {
			if (deleted !== undefined) {
				await db
					.updateTable(table)
					.set({ [deleted]: sql`now()` } as never)
					.where("id", "=", id)
					.execute();
				return;
			}
			await db.deleteFrom(table).where("id", "=", id).execute();
		},

		async restoreById(id) {
			if (deleted === undefined) {
				throw new Error("restoreById requires a soft-delete column");
			}
			await db
				.updateTable(table)
				.set({ [deleted]: null } as never)
				.where("id", "=", id)
				.execute();
		},

		async count(where) {
			const row = await live(
				db.selectFrom(table).select(sql<string>`count(*)`.as("value")),
				false,
				where,
			).executeTakeFirstOrThrow();
			return Number((row as { value: string }).value);
		},

		async exists(id) {
			const row = await live(
				db.selectFrom(table).select("id").where("id", "=", id),
			).executeTakeFirst();
			return row !== undefined;
		},

		async withTx(fn) {
			return (db as Kysely<unknown>)
				.transaction()
				.execute((tx) => fn(build<DB, T>(tx, tableName, options)));
		},
	};

	return repo;
}
