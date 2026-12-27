// Tells a Bash command that starts the end-to-end suite from one that only reads
// or mentions its script. When unsure, the answer is "starts it".

const SCRIPT = "e2e-smoke.sh";

// `make [options] test-e2e*` and `playwright [options] test`.
const OTHER_STARTERS = [
  /\bmake(\s+(-[CfIjlo]\s+\S+|--(directory|file|makefile)\s+\S+|-\S+|\w+=\S*))*\s+test-e2e/,
  /\bplaywright(@\S+)?(\s+(-c\s+\S+|--config\s+\S+|-\S+))*\s+test(?![\w-])/,
];
// What may precede a command: grouping, keywords, wrappers, environment
// assignments and package runners.
const PREFIX =
  /^([({]\s*|(then|do|else|if|while|!|time|nohup|sudo|exec|command|env)\s+|timeout\s+(-\S+\s+)*\S+\s+|\w+=("[^"]*"|'[^']*'|\S*)\s+|(npx|bunx|npm\s+(exec|x)|pnpm(\s+(exec|dlx))?|yarn(\s+(exec|dlx))?)\s+((-p|--package)\s+\S+\s+|-\S*\s+)*)+/;
// Commands that can run text they are given, as an argument or on stdin.
const RUNS_TEXT =
  /^(\S*\/)?(bash|sh|zsh|dash|eval|source|\.|xargs|find|ssh|su|watch|flock|docker)(\s|$)/;
// `git commit -m "$(cat <<'EOF' ... EOF)"`: the body is only a message.
const COMMIT_MESSAGE_HEREDOC =
  /(?<head>\bgit(\s+-C\s+\S+)?\s+commit\b[^\n;&|<>`$]*\s(-a?m|--message)[\s=]*)"\$\(cat <<-?\s*'(?<end>\w+)'\n((?!\k<end>\n)[^\n]*\n)*\k<end>\n\s*\)"/g;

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

const unquote = (text) => text.replace(/["'\\]/g, "");

const startsScript = (command) => {
  if (!unquote(command).includes(SCRIPT)) return false;
  const segments = splitCommands(command);
  return !segments || !segments.every(onlyReads);
};

/** Whether a starter stands where a command does, or is handed to a shell */
const startsOtherSuite = (command) => {
  const bare = unquote(command);
  if (!OTHER_STARTERS.some((re) => re.test(bare))) return false;
  const segments = splitCommands(command);
  if (!segments) return true;
  return segments.some((segment) => {
    const called = unquote(segment.replace(PREFIX, "")).replace(/^\S*\//, "");
    return (
      RUNS_TEXT.test(segment.replace(PREFIX, "")) ||
      OTHER_STARTERS.some((re) => called.search(re) === 0)
    );
  });
};

export function startsE2eSuite(command) {
  const code = command.replace(COMMIT_MESSAGE_HEREDOC, '$<head>"message"');
  return startsScript(code) || startsOtherSuite(code);
}
