// Tells a Bash command that starts the end-to-end suite from one that only reads
// or mentions its script. When unsure, the answer is "starts it".

const SCRIPT = "e2e-smoke.sh";

// `make [options] test-e2e*` and `playwright [options] test`, however the
// binary is reached (npx, npm exec, node_modules/.bin or PATH).
const OTHER_STARTERS = [
  /\bmake(\s+(-[CfIjlo]\s+\S+|--(directory|file|makefile)\s+\S+|-\S+|\w+=\S*))*\s+test-e2e/,
  /\bplaywright(@\S+)?(\s+(-c\s+\S+|--config\s+\S+|-\S+))*\s+test\b/,
];

// Commands that read or mention a file without running it.
const READERS =
  /^(rg|grep|cat|head|tail|less|ls|wc|diff|file|stat|echo|printf|cd|true)(\s|$)/;
const GIT_READERS =
  /^git(\s+-C\s+\S+)?\s+(add|blame|commit|diff|grep|log|show|status)(\s|$)/;
// Options with which a reader runs a program.
const RUNS_A_PROGRAM = /\s(--pre\b|--open-files-in-pager\b|-O)/;

const DRY_RUN =
  /^(\w+=\S*\s+)*E2E_SMOKE_DRY=1\s+(\w+=\S*\s+)*(bash\s+|sh\s+)?("[^"]*e2e-smoke\.sh"|'[^']*e2e-smoke\.sh'|[^\s"']*e2e-smoke\.sh)(\s*(\d*>&\d|(\d*>>?|&>)\s*[^\s<>&]+))*$/;

const QUOTED = /\\.|"(\\.|[^"\\])*"|'[^']*'/g;
// Duplicating a descriptor or discarding output writes no file.
const HARMLESS_REDIRECT = /\d*>&\d|(\d*>>?|&>)\s*\/dev\/null\b/g;

const writesAFile = (segment) =>
  segment.replace(QUOTED, "_").replace(HARMLESS_REDIRECT, "").includes(">");

/**
 * Splits a command line at its unquoted `;`, `&`, `|` and newlines. Returns null
 * for anything it cannot follow: substitutions, here-documents, comments,
 * ANSI quoting and unterminated quotes.
 */
function splitCommands(command) {
  const segments = [""];
  let quote = "";
  for (let i = 0; i < command.length; i++) {
    const char = command[i];
    const pair = char + (command[i + 1] ?? "");
    const previous = command[i - 1] ?? "";
    if (quote !== "'") {
      if (char === "`" || pair === "$(") return null;
      if (char === "\\") {
        segments[segments.length - 1] += pair;
        i++;
        continue;
      }
    }
    if (quote) {
      if (char === quote) quote = "";
    } else {
      if (pair === "$'" || pair === "<<" || pair === "<(" || pair === ">(")
        return null;
      if (char === "#" && /^[\s;&|]?$/.test(previous)) return null;
      // `2>&1` and `&>file` are redirections, not separators
      const redirect = char === "&" && (previous === ">" || pair === "&>");
      if (/[;&|\n]/.test(char) && !redirect) {
        segments.push("");
        continue;
      }
      if (char === '"' || char === "'") quote = char;
    }
    segments[segments.length - 1] += char;
  }
  return quote ? null : segments.map((s) => s.trim()).filter(Boolean);
}

const onlyReads = (segment) =>
  DRY_RUN.test(segment) ||
  ((READERS.test(segment) || GIT_READERS.test(segment)) &&
    !RUNS_A_PROGRAM.test(segment) &&
    !writesAFile(segment));

export function startsE2eSuite(command) {
  const bare = command.replace(/["'\\]/g, "");
  const mentions =
    bare.includes(SCRIPT) || OTHER_STARTERS.some((re) => re.test(bare));
  if (!mentions) return false;
  const segments = splitCommands(command);
  return !segments || !segments.every(onlyReads);
}
