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
    name: String!
    region: String
    country: String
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
    "Which service supplied the reading"
    source: String!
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
    reason: String!
  }

  type RankedActivity {
    activity: Activity!
    "Average of the scored days, or null when none could be scored"
    averageScore: Int
    days: [DayScore!]!
  }

  type Place {
    location: Location!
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
    "Looks up a city or town. Null when nothing matches."
    place(name: String!): Place
  }
`;
