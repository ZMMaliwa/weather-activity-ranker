import { ApolloServer } from "@apollo/server";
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
