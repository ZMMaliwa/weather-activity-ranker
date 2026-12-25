import { ApolloServer } from "@apollo/server";
import type { StandaloneServerContextFunctionArgument } from "@apollo/server/standalone";
import { GraphQLError } from "graphql";
import type { RateLimiter } from "../lib/rateLimiter.ts";
import type { PlaceService } from "../place/placeService.ts";
import { dedupeErrors, limitRootFields } from "./limits.ts";
import { createResolvers } from "./resolvers.ts";
import { typeDefs } from "./schema.ts";

/** The GraphQL server, wired the same way for the app and the tests. */
export function createApolloServer(service: PlaceService) {
  return new ApolloServer({
    typeDefs,
    resolvers: createResolvers(service),
    validationRules: [limitRootFields],
    plugins: [dedupeErrors],
  });
}

/**
 * The per-request context: counts the request against its client's limit and
 * refuses it with a 429 and a plain message once the limit is used up.
 * Clients are told apart by their address; behind a proxy this would need the
 * forwarded address, read from a trusted proxy only.
 */
export function rateLimitedContext(limiter: RateLimiter) {
  return async ({ req }: Pick<StandaloneServerContextFunctionArgument, "req">) => {
    if (!limiter.allow(req.socket.remoteAddress ?? "unknown")) {
      throw new GraphQLError("Too many requests. Wait a minute and try again.", {
        extensions: { code: "RATE_LIMITED", http: { status: 429 } },
      });
    }
    return {};
  };
}
