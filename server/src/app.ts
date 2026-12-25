import { existsSync } from "node:fs";
import { join, sep } from "node:path";
import type { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express5";
import express, { type RequestHandler } from "express";
import type { RateLimiter } from "./lib/rateLimiter.ts";

export interface AppOptions {
  /**
   * How many proxies in front of the app to trust for the visitor's address
   * (X-Forwarded-For). 0, the default, uses the connection's address, which is
   * right when nothing sits in front. Never set it higher than the real number
   * of proxies, or visitors could pick their own address and dodge the limit.
   */
  trustProxy?: number;
  /** An origin allowed to call /graphql from another site. Off by default. */
  corsOrigin?: string;
  /** The built client to serve alongside the API, if it exists. */
  staticDir?: string;
}

/**
 * One service for the API and the page: /graphql, a /healthz check for the
 * host, and the built client for everything else. Keeping them on one origin
 * means no CORS and one URL to share. `server` must already be started.
 */
export function createApp(server: ApolloServer, limiter: RateLimiter, options: AppOptions = {}) {
  const app = express();
  app.disable("x-powered-by");
  if (options.trustProxy) app.set("trust proxy", options.trustProxy);

  app.get("/healthz", (_req, res) => {
    res.type("text").send("ok");
  });

  app.use(
    "/graphql",
    cors(options.corsOrigin),
    rateLimit(limiter),
    express.json({ limit: "100kb" }),
    expressMiddleware(server),
  );

  const dir = options.staticDir;
  if (dir && existsSync(join(dir, "index.html"))) {
    app.use(
      express.static(dir, {
        setHeaders(res, path) {
          // Vite puts a content hash in asset names, so they never change; the page itself must always be re-checked.
          res.setHeader("Cache-Control", path.includes(`${sep}assets${sep}`) ? "public, max-age=31536000, immutable" : "no-cache");
        },
      }),
    );
    // The app has a single page, so any other GET gets it.
    app.get("/{*path}", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(join(dir, "index.html"));
    });
  }
  return app;
}

/**
 * Counts each API request against its client and turns it away with a 429 and
 * a plain message once the limit is used up, before the body is even read.
 * Clients are told apart by `req.ip`: the connection's address, or with
 * trustProxy set, the one the trusted proxy forwarded.
 */
function rateLimit(limiter: RateLimiter): RequestHandler {
  return (req, res, next) => {
    // A CORS preflight isn't a query; let it through uncounted.
    if (req.method === "OPTIONS" || limiter.allow(req.ip ?? "unknown")) return next();
    res.setHeader("Retry-After", "60");
    res.status(429).json({
      errors: [{ message: "Too many requests. Wait a minute and try again.", extensions: { code: "RATE_LIMITED" } }],
    });
  };
}

function cors(origin: string | undefined): RequestHandler {
  return (req, res, next) => {
    if (!origin) return next();
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    if (req.method !== "OPTIONS") return next();
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "content-type");
    res.setHeader("Access-Control-Max-Age", "600");
    res.sendStatus(204);
  };
}
