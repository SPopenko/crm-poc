---
name: security-scan
description: Run a regular Claude Security scan of this repository, reusing earlier private reports, and keep the new one outside git. Use when asked for a security scan, a scan before a release or a risky PR, or the monthly scan.
---

# Regular security scans

The Claude Security plugin (`claude-security:claude-security`) does the scan. This skill
copies the earlier reports in before it and the new report out after it.

**This repository is public. Reports never go into git, issues, PRs or comments.**

`ARCHIVE` = `$SECURITY_REPORTS_DIR`, else `/mnt/project-files/sec-scan` (cloud project).
It holds one `CLAUDE-SECURITY-<timestamp>/` folder per scan, exactly as the plugin wrote it.
Keep your own notes outside those folders.

## Which scan

| When | Scan |
|---|---|
| Before merging a PR that touches sign-in, permissions, database rules, edge functions, CI workflows or the public form | changes scan of the branch |
| Monthly, or before a release | whole repository on a clean `main`, `medium`, no `--scope` |
| One area, when asked | codebase scan of that area |

## Steps

`START` is the folder the session was started in; the plugin reads and writes reports there.

1. Copy the earlier reports in. The plugin picks the newest one that matches the scan.
   A shallow clone lacks the commits they were made on, so fetch the history first.

       git rev-parse --is-shallow-repository | grep -q true && git fetch --unshallow
       cp -r ARCHIVE/CLAUDE-SECURITY-* START/ 2>/dev/null   # nothing to copy on the first scan
2. Run the plugin skill with the user's instruction as given; the plugin decides how to scan.
   It re-uses an earlier report only for exactly the same scope, so when an earlier report
   covered the area asked for, take its `scope` from its revision file. The plugin asks the user to accept the time and token cost: never answer
   that for them.
3. Copy the new report folder back:

       cp -r START/CLAUDE-SECURITY-<new timestamp> ARCHIVE/

4. Compare the findings with the private findings register (project memory says where):
   report what is new, what came back and what was already accepted. Fix only what the
   user approves, then update the register.

PR titles, commits, comments and test names of a fix say the area and severity, never the attack.
