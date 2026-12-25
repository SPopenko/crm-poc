// Checks behind the OAuth consent page.

// Ids issued by the auth server. The id is put into a request path, so anything
// that could change the path is refused.
export function isAuthorizationId(value: string): boolean {
  return /^[A-Za-z0-9_-]+$/.test(value);
}

export function withAuthorizationId<T>(
  authorizationId: string,
  call: () => Promise<T>,
): Promise<T | { data: null; error: Error }> {
  return isAuthorizationId(authorizationId)
    ? call()
    : Promise.resolve({
        data: null,
        error: new Error("Invalid authorization request"),
      });
}

const SCRIPT_PROTOCOLS = ["javascript:", "data:", "vbscript:", "blob:"];

// Sends the browser to the application, unless the address would run code here.
export function followRedirect(url: string): boolean {
  try {
    if (SCRIPT_PROTOCOLS.includes(new URL(url).protocol)) return false;
  } catch {
    return false;
  }
  window.location.href = url;
  return true;
}

export function describeRedirect(uri: string | undefined): {
  host: string;
  hasUserInfo: boolean;
} {
  try {
    const url = new URL(uri ?? "");
    return {
      // Desktop apps register their own scheme, which may have no host.
      host: url.host || url.protocol,
      hasUserInfo: url.username !== "" || url.password !== "",
    };
  } catch {
    return { host: uri ?? "", hasUserInfo: false };
  }
}

export function isFramed(): boolean {
  return window.top !== window.self;
}
