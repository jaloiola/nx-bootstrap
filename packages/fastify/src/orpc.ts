// The oRPC middlewares every service's procedures share. The plugin that
// mounts the router is a Fastify plugin and stays on the root export.
export { mapNotFound } from "./orpc-errors.js";
