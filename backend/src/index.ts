import "./000-core/config.js";
import Fastify from "fastify";
import { registerCors } from "./100-middleware/cors.js";
import { registerDocs } from "./100-middleware/docs.js";
import { TrustedProxy } from "./100-middleware/trusted-proxy.js";
import { registerRoutes } from "./200-routes/register-routes.js";
import { startTicketCleanup } from "./850-tickets/cleanup.js";
import { readIpSecret } from "./850-tickets/ip-hash.js";
import { startAdmin } from "./950-admin/server.js";

// nginx is the only public entry point. X-Forwarded-For is believed only when the TCP peer is
// the nginx container (looked up by its service name), and only the one address nginx wrote;
// from any other peer request.ip is the peer itself. See trusted-proxy.ts.
// 20: no silent fallback to unkeyed IP hashes: without TICKETS_IP_SECRET the backend does not start.
readIpSecret();

const trustedProxy = new TrustedProxy({
  host: process.env.TRUSTED_PROXY_HOST ?? "nginx",
});

const app = Fastify({
  logger: true,
  trustProxy: trustedProxy.trust,
});

trustedProxy.attachLogger(app.log);
app.addHook("onClose", async () => {
  trustedProxy.stop();
});
// First lookup before listening (bounded, never throws): requests are not accepted before the
// trusted address is known, and if the lookup fails nothing is trusted.
await trustedProxy.start();

await registerCors(app);
await registerDocs(app);
await registerRoutes(app);

// 20: expired IP hashes and the ticket retention rules, every 15 minutes (see 850-tickets/cleanup.ts).
const stopTicketCleanup = startTicketCleanup(app.log);
app.addHook("onClose", async () => {
  stopTicketCleanup();
});

const port = Number(process.env.PORT ?? 3000);

try {
  await app.listen({ port, host: "0.0.0.0" });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

// 21: private ticket admin on its own port (loopback-published, SSH tunnel). Started after the public API is
// listening; never throws, so a missing ADMIN_TOKEN or an admin startup error can't stop the public API.
await startAdmin(app.log);
