// The public address of the app, as the APP_URL function secret holds it.

/** With exactly one trailing slash */
export const withTrailingSlash = (url: string): string =>
  `${url.trim().replace(/\/+$/, "")}/`;

/**
 * The GitHub Pages address of the repository behind a git remote, built as
 * deploy.yml does. Undefined when the remote is missing or not on GitHub.
 */
export const defaultAppUrl = (
  remoteUrl: string | undefined,
): string | undefined => {
  const match = remoteUrl
    ?.trim()
    .match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
  if (!match) return undefined;
  const [, owner, repository] = match;
  return `https://${owner.toLowerCase()}.github.io/${repository}/`;
};
