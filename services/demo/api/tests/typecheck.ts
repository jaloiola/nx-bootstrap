// Compile-time only: every @ts-expect-error line must be a real type error.
import type { ApiClientType } from "demo-contract";

declare const client: ApiClientType;

const ok: Promise<{ id: string; name: string } | null> = client.account.get({
	id: "a",
});
void ok;

// @ts-expect-error unknown procedure
client.account.nope({ id: "a" });
// @ts-expect-error wrong input field
client.account.get({ ide: "a" });
// @ts-expect-error id is a string
client.account.get({ id: 1 });
// @ts-expect-error output has no such field
const bad: Promise<{ email: string } | null> = client.account.get({ id: "a" });
void bad;
