// Checks on SQL written by a model.
//
// There is deliberately no SQL parser here: a second grammar reads some
// statements differently from Postgres. Everything is decided on the tokens
// Postgres would see (sqlTokens.ts), and what only the database can tell (is
// this name a schema, a function, a table?) is returned as `references`, which
// rlsPostgres.ts checks against the catalog before the statement runs.
import {
  ALLOWED_FUNCTIONS,
  KEYWORDS_BEFORE_PAREN,
} from "./allowedFunctions.ts";
import type { SqlReferences } from "./rlsPostgres.ts";
import { tokenizeSql, type SqlToken } from "./sqlTokens.ts";

export interface PreparedSql {
  // The statement without comments and without its final semicolon.
  sql: string;
  references: SqlReferences;
  // Writes only: where the INSERT, UPDATE or DELETE that follows the CTEs
  // starts in `sql`, and whether it returns rows.
  write?: { mainAt: number; returning: boolean };
}

export type Preparation = PreparedSql | { error: string };

const WRITE_VERBS = new Set(["insert", "update", "delete"]);

// Postgres folds unquoted ASCII letters only; quoted names are exact.
function identifier({ kind, value }: SqlToken): string {
  return kind === "word"
    ? value.replace(/[A-Z]/g, (letter) => letter.toLowerCase())
    : value;
}

const isName = (token: SqlToken | undefined) =>
  token?.kind === "word" || token?.kind === "quoted";

const word = (token: SqlToken | undefined) =>
  token?.kind === "word" ? identifier(token) : "";

// Parenthesis and bracket depth at each token.
function depths(tokens: SqlToken[]): number[] {
  let depth = 0;
  return tokens.map(({ value, kind }) => {
    if (kind === "symbol" && (value === ")" || value === "]")) depth -= 1;
    const current = depth;
    if (kind === "symbol" && (value === "(" || value === "[")) depth += 1;
    return current;
  });
}

// True when the name at `index` follows INTO (a target table and its column
// list) or AS (an alias and its column list), so "(" does not call it.
function namesRelation(tokens: SqlToken[], index: number): boolean {
  let start = index;
  if (tokens[start - 1]?.value === ".") start -= 2;
  return ["into", "as"].includes(word(tokens[start - 1]));
}

function findDisallowedCall(tokens: SqlToken[]): string | null {
  for (let index = 0; index < tokens.length - 1; index += 1) {
    const token = tokens[index];
    if (!isName(token) || tokens[index + 1].value !== "(") continue;
    const name = token.value.toLowerCase();
    if (token.kind === "word" && KEYWORDS_BEFORE_PAREN.has(name)) continue;
    if (ALLOWED_FUNCTIONS.has(name) || namesRelation(tokens, index)) continue;
    return `Function "${token.value}" is not allowed.`;
  }
  return null;
}

// Functions that can return a value many times larger than what they are given.
const GROWING = new Set([
  "replace",
  "regexp_replace",
  "concat",
  "concat_ws",
  "array_to_string",
]);
// The argument that gets repeated, by function.
const REPEATED_ARGUMENT: Record<string, number> = {
  replace: 2,
  regexp_replace: 2,
  concat_ws: 0,
  array_to_string: 1,
  string_agg: 1,
};
const MAX_GROWING_CALLS = 4;
const MAX_REPEATED_LENGTH = 16;
const MAX_CONCAT_ARGUMENTS = 20;
const MAX_CONCATENATIONS = 10;

// The arguments of the call whose "(" is at `open`.
function argumentsOf(tokens: SqlToken[], open: number): SqlToken[][] {
  const args: SqlToken[][] = [[]];
  let depth = 0;
  for (const token of tokens.slice(open + 1)) {
    if (token.value === ")" && token.kind === "symbol" && depth === 0) break;
    if (token.kind === "symbol" && "([".includes(token.value)) depth += 1;
    if (token.kind === "symbol" && ")]".includes(token.value)) depth -= 1;
    if (token.kind === "symbol" && token.value === "," && depth === 0) {
      args.push([]);
    } else {
      args[args.length - 1].push(token);
    }
  }
  return args;
}

function isShortLiteral(argument: SqlToken[]): boolean {
  const [first, next] = argument;
  return (
    first?.kind === "string" &&
    first.value.length <= MAX_REPEATED_LENGTH + 2 &&
    (next === undefined || next.value === ":" || word(next) === "order")
  );
}

// A short statement must not be able to build an enormous value or row set.
export const MAX_SQL_LENGTH = 20_000;

function findUnboundedConstruct(tokens: SqlToken[]): string | null {
  if (tokens.some((token) => token.value.toLowerCase() === "recursive")) {
    return "Recursive queries are not allowed.";
  }
  const concatenations = tokens.filter(
    (token, index) => token.value === "|" && tokens[index + 1]?.value === "|",
  ).length;
  if (concatenations > MAX_CONCATENATIONS) {
    return `Use at most ${MAX_CONCATENATIONS} "||" operators, or concat_ws().`;
  }
  let growing = 0;
  for (let index = 0; index < tokens.length - 1; index += 1) {
    if (!isName(tokens[index]) || tokens[index + 1].value !== "(") continue;
    const name = tokens[index].value.toLowerCase();
    if (GROWING.has(name)) growing += 1;
    const repeated = REPEATED_ARGUMENT[name];
    const isConcat = name === "concat" || name === "concat_ws";
    if (repeated === undefined && !isConcat) continue;
    const args = argumentsOf(tokens, index + 1);
    if (isConcat && args.length > MAX_CONCAT_ARGUMENTS) {
      return `${name}() takes at most ${MAX_CONCAT_ARGUMENTS} arguments.`;
    }
    if (repeated !== undefined && args[repeated]) {
      if (!isShortLiteral(args[repeated])) {
        return `The separator or replacement of ${name}() must be a text of at most ${MAX_REPEATED_LENGTH} characters.`;
      }
    }
  }
  return growing > MAX_GROWING_CALLS
    ? `Use at most ${MAX_GROWING_CALLS} calls to ${[...GROWING].join(", ")}.`
    : null;
}

// The table named after INSERT INTO, UPDATE or DELETE FROM, for every one of
// them in the statement, including those inside CTEs.
function findTargets(
  tokens: SqlToken[],
): { targets: string[] } | { error: string } {
  const targets: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const verb = word(tokens[index]);
    if (!WRITE_VERBS.has(verb)) continue;
    // ON CONFLICT DO UPDATE and FOR [NO KEY] UPDATE name no table.
    const previous = word(tokens[index - 1]);
    if (verb === "update" && ["do", "for", "key"].includes(previous)) continue;
    let at = index + 1;
    if (verb !== "update") {
      if (word(tokens[at]) !== (verb === "insert" ? "into" : "from")) {
        return { error: `Unexpected "${verb}".` };
      }
      at += 1;
    }
    if (word(tokens[at]) === "only") at += 1;
    if (tokens[at + 1]?.value === ".") {
      if (identifier(tokens[at]) !== "public") {
        return { error: "Only the tables of the CRM can be modified." };
      }
      at += 2;
    }
    if (!isName(tokens[at])) return { error: "Name the table to modify." };
    targets.push(identifier(tokens[at]));
  }
  return { targets };
}

// Names before and after a dot. After a dot, Postgres also calls a function
// written without parentheses, so the catalog decides what each of them is.
function findDottedNames(tokens: SqlToken[]) {
  const qualifiers = new Set<string>();
  const members = new Set<string>();
  tokens.forEach((token, index) => {
    if (token.value !== "." || token.kind !== "symbol") return;
    const before = tokens[index - 1];
    const after = tokens[index + 1];
    if (isName(before)) qualifiers.add(identifier(before));
    if (isName(after) && tokens[index + 2]?.value !== "(") {
      members.add(identifier(after));
    }
  });
  return { qualifiers: [...qualifiers], members: [...members] };
}

// The statement without its final semicolon, as one list of tokens.
function readStatement(
  sql: string,
): { sql: string; tokens: SqlToken[] } | { error: string } {
  if (sql.length > MAX_SQL_LENGTH) {
    return { error: `SQL is longer than ${MAX_SQL_LENGTH} characters.` };
  }
  const tokenized = tokenizeSql(sql);
  if ("error" in tokenized) return tokenized;
  let { tokens, text } = tokenized;
  const last = tokens[tokens.length - 1];
  if (last?.value === ";" && last.kind === "symbol") {
    tokens = tokens.slice(0, -1);
    text = text.slice(0, last.at);
  }
  if (tokens.length === 0) return { error: "Empty query." };
  if (tokens.some(({ kind, value }) => kind === "symbol" && value === ";")) {
    return { error: "Only a single statement is allowed." };
  }
  return { sql: text, tokens };
}

export function prepareRead(input: string): Preparation {
  const statement = readStatement(input);
  if ("error" in statement) return statement;
  const { sql, tokens } = statement;
  const first = word(tokens.find(({ value }) => value !== "("));
  const writes = tokens.some((token, index) => {
    const name = word(token);
    if (name === "update") {
      return !["for", "key"].includes(word(tokens[index - 1]));
    }
    return name === "insert" || name === "delete" || name === "into";
  });
  if ((first !== "select" && first !== "with") || writes) {
    return {
      error:
        "Only SELECT queries are allowed here. Use the mutate tool for data modifications.",
    };
  }
  const error = findDisallowedCall(tokens) ?? findUnboundedConstruct(tokens);
  if (error) return { error };
  return {
    sql,
    references: { ...findDottedNames(tokens), targets: [] },
  };
}

export function prepareWrite(input: string): Preparation {
  const statement = readStatement(input);
  if ("error" in statement) return statement;
  const { sql, tokens } = statement;
  const depth = depths(tokens);
  // With CTEs, the main statement is the verb right after the last of them.
  const main =
    word(tokens[0]) === "with"
      ? tokens.findIndex(
          (token, index) =>
            depth[index] === 0 &&
            tokens[index - 1]?.value === ")" &&
            [...WRITE_VERBS, "select", "values", "table", "merge"].includes(
              word(token),
            ),
        )
      : 0;
  const writeError = {
    error: "Only INSERT, UPDATE, and DELETE statements are supported.",
  };
  if (main < 0 || !WRITE_VERBS.has(word(tokens[main]))) return writeError;
  if (tokens.some((token) => word(token) === "merge")) return writeError;
  const found = findTargets(tokens);
  if ("error" in found) return found;
  // SELECT ... INTO would create a table.
  if (
    tokens.some(
      (token, index) =>
        word(token) === "into" && word(tokens[index - 1]) !== "insert",
    )
  ) {
    return writeError;
  }
  const error = findDisallowedCall(tokens) ?? findUnboundedConstruct(tokens);
  if (error) return { error };
  return {
    sql,
    references: { ...findDottedNames(tokens), targets: found.targets },
    write: {
      mainAt: tokens[main].at,
      returning: tokens.some(
        (token, index) =>
          index > main && depth[index] === 0 && word(token) === "returning",
      ),
    },
  };
}

const errorOf = (prepared: Preparation) =>
  "error" in prepared ? prepared.error : null;

export const validateReadOnly = (sql: string) => errorOf(prepareRead(sql));
export const validateWrite = (sql: string) => errorOf(prepareWrite(sql));
