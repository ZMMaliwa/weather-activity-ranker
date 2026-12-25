export const typeDefs = `#graphql
  enum Activity {
    SKIING
    SURFING
    OUTDOOR_SIGHTSEEING
    INDOOR_SIGHTSEEING
  }

  type Location {
    name: String!
    region: String
    country: String
    latitude: Float!
    longitude: Float!
  }

  type DayScore {
    "ISO date in the location's timezone"
    date: String!
    "0-100, or null when the activity can't be judged"
    score: Int
    reason: String!
  }

  type RankedActivity {
    activity: Activity!
    "Average of the scored days, or null when none could be scored"
    averageScore: Int
    days: [DayScore!]!
  }

  type CityRanking {
    location: Location!
    "Best first"
    activities: [RankedActivity!]!
  }

  type Query {
    "Ranks activities for the next 7 days. Null when no place matches."
    cityRanking(city: String!): CityRanking
  }
`;
