// The specs wipe the database and sign in to it: only a local one is allowed
export const assertLocalDatabase = (url: string, source: string) => {
  const { hostname, host } = new URL(url);
  if (!["127.0.0.1", "localhost"].includes(hostname)) {
    throw new Error(
      `End-to-end tests only run against a local database, but ${source} points at ${host}.`,
    );
  }
};
