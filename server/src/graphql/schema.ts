export const typeDefs = `#graphql
  enum Activity {
    SKIING
    SURFING
    OUTDOOR_SIGHTSEEING
    INDOOR_SIGHTSEEING
  }

  enum Condition {
    CLEAR
    PARTLY_CLOUDY
    CLOUDY
    FOG
    DRIZZLE
    RAIN
    SNOW
    THUNDERSTORM
  }

  type Location {
    "Pass to place(id:) to load exactly this place"
    id: ID
    name: String!
    region: String
    country: String
    "ISO 3166-1 alpha-2, e.g. ZA"
    countryCode: String
    latitude: Float!
    longitude: Float!
  }

  type CurrentConditions {
    temperatureC: Float!
    feelsLikeC: Float!
    "Relative humidity, 0-100"
    humidity: Int!
    windKmh: Float!
    "Where the wind blows from, 0-360 with 0 as north"
    windDirectionDeg: Float
    windGustKmh: Float
    dewPointC: Float
    pressureHpa: Float
    visibilityKm: Float
    uvIndex: Float
    condition: Condition!
    isDay: Boolean!
  }

  type HourForecast {
    "Local time, e.g. 2026-01-01T14:00"
    time: String!
    temperatureC: Float!
    condition: Condition!
    "0-100"
    precipitationChance: Int
    uvIndex: Float
    isDay: Boolean!
  }

  type DayForecast {
    "ISO date in the location's timezone"
    date: String!
    condition: Condition!
    tempMaxC: Float!
    tempMinC: Float!
    precipitationMm: Float!
    "0-100"
    precipitationChance: Int
    windMaxKmh: Float!
    uvIndexMax: Float
    "Local time, e.g. 2026-01-01T05:33"
    sunrise: String
    sunset: String
  }

  type DayScore {
    "ISO date in the location's timezone"
    date: String!
    "0-100, or null when the activity can't be judged"
    score: Int
    "A few words, e.g. Waves too small"
    reason: String!
    "The same in a plain sentence, for people who skip the scores"
    explanation: String!
  }

  type RankedActivity {
    activity: Activity!
    "Average of the scored days, or null when none could be scored"
    averageScore: Int
    days: [DayScore!]!
  }

  "Who the weather data comes from, to credit on the page"
  type WeatherSource {
    name: String!
    url: String!
  }

  type Place {
    location: Location!
    source: WeatherSource!
    "Offset from UTC in seconds, for working out the place's local time"
    utcOffsetSeconds: Int!
    current: CurrentConditions!
    "The next 24 hours"
    hourly: [HourForecast!]!
    "Today and the next six days"
    daily: [DayForecast!]!
    "Activities for the next 7 days, best first"
    activities: [RankedActivity!]!
  }

  type Query {
    "A place by id (exact) or by name (best match). Give exactly one. Null when nothing matches."
    place(name: String, id: ID): Place
    "Suggestions for a partial name, best first. Empty for fewer than 2 characters."
    searchPlaces(query: String!, limit: Int = 6): [Location!]!
  }
`;
