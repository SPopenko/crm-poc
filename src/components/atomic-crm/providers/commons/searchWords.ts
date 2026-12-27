// these characters are part of the syntax of a PostgREST "or" filter
const SEPARATORS = /[\s,()"\\]+/;

/** The words a `q` search requires, the same in both providers */
export const toSearchWords = (q: string): string[] =>
  q.split(SEPARATORS).filter(Boolean);
