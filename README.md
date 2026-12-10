# nx-bootstrap

A layered TypeScript monorepo on Nx and pnpm. Domain services are split into core, contract, dal and api packages, and the boundaries between them are enforced by lint.

## Layout

```
packages/          shared code: dx (configs), dal (Kysely repositories), settings, observability, fastify (plugins)
services/<domain>/ one folder per domain, with core, contract, dal and api inside
apps/              deployable apps
platform/          infrastructure
```

The `demo` domain shows the whole path:

| Package | Layer | Role |
|---|---|---|
| `demo-core` | `layer-core` | types and ports, no dependencies |
| `demo-contract` | `layer-contract` | oRPC contract (Zod) plus RPC and OpenAPI client factories |
| `demo-dal` | `layer-dal` | Kysely tables, migrations, repositories |
| `demo-api` | `layer-service` | Fastify server that implements the contract against the DAL |

Each project declares its tags in `package.json` under `nx.tags`. `eslint.config.mjs` holds the table of which layer may import which, enforced with `@nx/enforce-module-boundaries`. For example, core can't import the DAL, and a contract can't import a service.

## Stack

- pnpm workspaces with a version catalog, Node 24
- Nx for task running and caching (`build`, `lint`, `boundaries`, `test`, `typecheck`)
- Biome for lint and format, ESLint only for module boundaries
- tsup for builds, tsc for declarations, Vitest for tests
- Fastify with oRPC (contract-first, served as OpenAPI with a Scalar reference)
- Kysely for the DAL, with file-based migrations and PGlite for in-process Postgres tests

## Commands

```sh
pnpm install
pnpm nx run-many -t build lint boundaries test typecheck
pnpm nx graph
```

A service starts with `DATABASE_URL`, `PORT` and `MOUNT_PREFIX` set:

```sh
pnpm --filter demo-dal db:migrate
pnpm --filter demo-api start
```

## Type safety

The contract's Zod schemas are the single source for the wire types. The server implements the contract, so a handler returning the wrong shape fails to compile. The clients are typed from the same contract, so a wrong call fails to compile too. `services/demo/api/tests/typecheck.ts` holds deliberate mistakes behind `@ts-expect-error`, and the check fails if any of them compiles.

## Auth with OIDC

The goal: services trust tokens from one issuer you control, and upstream identity providers such as Okta or Auth0 sit behind it. That pattern is an identity broker (federation). Apps and services only ever see your issuer's tokens.

Three separate jobs, each with its own tool:

- **Verifying tokens** in a service: `jose` or `fast-jwt`, checking a JWKS URL, issuer and audience. Services don't care who the user logged in with, only that your issuer signed the token.
- **Logging in through an upstream** (acting as a client of Okta or Auth0): `@fastify/oauth2`, or `openid-client` for full OIDC with discovery.
- **Being the issuer** (minting tokens, serving `/.well-known/openid-configuration`, the JWKS, and the authorize and token endpoints): `node-oidc-provider`. It is the certified Node OIDC provider library, and it is Koa-based, so mount it on Fastify through `@fastify/middie` or run it as its own small service.

Building the issuer yourself means owning account linking (mapping an Okta or Auth0 identity to your user), the login and consent screens, key rotation and sessions. Running a broker instead removes that work: Dex (small), Keycloak (full), Ory Hydra with Kratos, or Authentik. The Fastify services then only verify tokens.

Recommendation: run a broker beside the services and keep Fastify as the verifier, unless the issuer needs to live in this codebase.

## License

ISC
