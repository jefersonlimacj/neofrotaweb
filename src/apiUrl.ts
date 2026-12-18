export const apiUrl = import.meta.env.VITE_GRAPHQL_URL ||
  (import.meta.env.DEV ? "http://localhost:4000/graphql" : "https://api.neofrota.com/graphql");
