// A small tokenizer that reads SQL the way Postgres does, for the checks that
// must not depend on how a third-party parser reads the same text. Constructs
// whose reading is harder to get exactly right (escape strings, Unicode
// escapes, dollar quoting) are refused rather than interpreted.

export interface SqlToken {
  kind: "word" | "quoted" | "string" | "number" | "symbol";
  // Identifier text without its quotes; raw text for other kinds.
  value: string;
  // Offset of the token in the comment-free text.
  at: number;
}

export type TokenizedSql =
  // `text` is the statement with every comment replaced by a space.
  { tokens: SqlToken[]; text: string } | { error: string };

const SPACE = /[ \t\n\r\f\v]/;
// Postgres treats every non-ASCII character as part of an identifier.
const WORD_START = /[A-Za-z_\u0080-\uffff]/;
const WORD_PART = /[A-Za-z0-9_$\u0080-\uffff]/;
const DIGIT = /[0-9]/;

// Index just after a comment starting at `from`, or null if unterminated.
function endOfComment(sql: string, from: number): number | null {
  if (sql.startsWith("--", from)) {
    const newline = sql.slice(from).search(/[\n\r]/);
    return newline === -1 ? sql.length : from + newline;
  }
  // Block comments nest in Postgres.
  let depth = 0;
  let index = from;
  while (index < sql.length) {
    if (sql.startsWith("/*", index)) {
      depth += 1;
      index += 2;
    } else if (sql.startsWith("*/", index)) {
      depth -= 1;
      index += 2;
      if (depth === 0) return index;
    } else {
      index += 1;
    }
  }
  return null;
}

// Index just after the closing quote, where a doubled quote is a literal one.
function endOfQuoted(sql: string, from: number): number | null {
  const quote = sql[from];
  let index = from + 1;
  while (index < sql.length) {
    if (sql[index] !== quote) {
      index += 1;
    } else if (sql[index + 1] === quote) {
      index += 2;
    } else {
      return index + 1;
    }
  }
  return null;
}

function endOfRun(sql: string, from: number, part: RegExp): number {
  let index = from;
  while (index < sql.length && part.test(sql[index])) index += 1;
  return index;
}

// Index just after a numeric literal, or null when letters are glued to it
// (Postgres versions disagree on where such text splits).
function endOfNumber(sql: string, from: number): number | null {
  const match = /^(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(sql.slice(from));
  const end = from + (match?.[0].length ?? 1);
  return end < sql.length && WORD_PART.test(sql[end]) ? null : end;
}

export function tokenizeSql(sql: string): TokenizedSql {
  const tokens: SqlToken[] = [];
  let text = "";
  let index = 0;
  while (index < sql.length) {
    const char = sql[index];
    const rest = sql.slice(index, index + 3);
    let end: number | null = index + 1;
    if (char === "\0") {
      return { error: "Invalid character in SQL." };
    } else if (rest.startsWith("--") || rest.startsWith("/*")) {
      end = endOfComment(sql, index);
      if (end === null) return { error: "Unterminated comment." };
      text += " ";
      index = end;
      continue;
    } else if (/^([eE]'|[uU]&["'])/.test(rest)) {
      return { error: "Escape and Unicode-escape literals are not allowed." };
    } else if (char === "$") {
      return { error: "Dollar quoting and parameters are not allowed." };
    } else if (char === "'" || char === '"') {
      end = endOfQuoted(sql, index);
      if (end === null) return { error: "Unterminated quoted text." };
      tokens.push(
        char === "'"
          ? { kind: "string", value: sql.slice(index, end), at: text.length }
          : {
              at: text.length,
              kind: "quoted",
              value: sql.slice(index + 1, end - 1).replaceAll('""', '"'),
            },
      );
    } else if (WORD_START.test(char)) {
      end = endOfRun(sql, index, WORD_PART);
      tokens.push({
        kind: "word",
        value: sql.slice(index, end),
        at: text.length,
      });
    } else if (
      DIGIT.test(char) ||
      (char === "." && DIGIT.test(sql[index + 1] ?? ""))
    ) {
      end = endOfNumber(sql, index);
      if (end === null) {
        return { error: "Put a space between a number and the next word." };
      }
      tokens.push({
        kind: "number",
        value: sql.slice(index, end),
        at: text.length,
      });
    } else if (!SPACE.test(char)) {
      tokens.push({ kind: "symbol", value: char, at: text.length });
    }
    text += sql.slice(index, end);
    index = end;
  }
  return { tokens, text };
}
