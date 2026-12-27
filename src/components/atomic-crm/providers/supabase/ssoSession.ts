// A session in the page address is taken only if this tab has just asked for a
// single sign-on.

const KEY = "crm.sso_started_at";
const MAX_AGE_MS = 10 * 60 * 1000;

export const markSsoStarted = () =>
  window.sessionStorage.setItem(KEY, String(Date.now()));

/** For the detectSessionInUrl option of the Supabase client */
export const acceptSsoSession = (
  _url: URL,
  params: { [parameter: string]: string },
) => {
  if (!params.access_token && !params.error_description) return false;
  const startedAt = Number(window.sessionStorage.getItem(KEY));
  window.sessionStorage.removeItem(KEY);
  return Date.now() - startedAt < MAX_AGE_MS;
};
