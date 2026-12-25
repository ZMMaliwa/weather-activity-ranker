import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { createResolvers } from "./graphql/resolvers.ts";
import { typeDefs } from "./graphql/schema.ts";
import { RankingService } from "./ranking/rankingService.ts";
import { scorers } from "./scoring/index.ts";
import { CachedWeatherProvider } from "./weather/cachedProvider.ts";
import { OpenMeteoProvider } from "./weather/openMeteo.ts";

const weather = new CachedWeatherProvider(new OpenMeteoProvider());
const service = new RankingService(weather, scorers);
const server = new ApolloServer({ typeDefs, resolvers: createResolvers(service) });

const { url } = await startStandaloneServer(server, {
  listen: { port: Number(process.env.PORT ?? 4000) },
});
console.log(`GraphQL server ready at ${url}`);
