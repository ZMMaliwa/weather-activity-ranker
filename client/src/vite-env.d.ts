interface ImportMetaEnv {
  /** Where the GraphQL API lives in a production build. Unset in development, where Vite proxies /graphql. */
  readonly VITE_API_URL?: string;
}
