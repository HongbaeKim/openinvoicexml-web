import type { FastifyInstance } from "fastify";
import cors from "@fastify/cors";

export async function registerCors(app: FastifyInstance): Promise<void> {
  await app.register(cors, {
    origin: process.env.ALLOWED_ORIGIN ?? "http://localhost:8080",
    // 24: the session cookie (HttpOnly, SameSite=Strict) is sent on the site's own credentialed requests. Only for
    // the single exact origin above, never a wildcard.
    credentials: true,
  });
}
