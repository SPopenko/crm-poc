// Tells a Bash command that starts the end-to-end suite from one that only reads
// or mentions its script. When unsure, the answer is "starts it".

const SCRIPT = "e2e-smoke.sh";

const OTHER_STARTERS = /(npx\s+playwright\s+test|make\s+test-e2e)/;

// Commands that read or mention a file without running it.
const READERS =
  /^(rg|grep|cat|head|tail|less|ls|wc|diff|file|stat|echo|printf|cd|true)(\s|$)/;
const GIT_READERS =
  /^git(\s+-C\s+\S+)?\s+(add|blame|commit|diff|grep|log|show|status)(\s|$)/;
// Options with which a reader runs a program.
const RUNS_A_PROGRAM = /\s(--pre\b|--open-files-in-pager\b|-O)/;

const DRY_RUN =
  /^(\w+=\S*\s+)*E2E_SMOKE_DRY=1\s+(\w+=\S*\s+)*(bash\s+|sh\s+)?\S*e2e-smoke\.sh$/;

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
    !RUNS_A_PROGRAM.test(segment));

export function startsE2eSuite(command) {
  if (OTHER_STARTERS.test(command)) return true;
  if (!command.replace(/["'\\]/g, "").includes(SCRIPT)) return false;
  const segments = splitCommands(command);
  return !segments || !segments.every(onlyReads);
}
