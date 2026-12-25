// The MCP tools run model-written SQL, so they must not log in as `postgres`:
// a statement could switch back to it. `mcp_authenticator` (see the migration)
// can only become `authenticated`. Its password is derived from the database
// URL the function already holds, so there is no extra secret to set up.
import { createHash, createHmac, pbkdf2Sync } from "node:crypto";

export const MCP_LOGIN_ROLE = "mcp_authenticator";
const SCRAM_ITERATIONS = 4096;

function hmac(key: string | Uint8Array, text: string) {
  return createHmac("sha256", key).update(text).digest();
}

export interface McpLogin {
  connectionString: string;
  // Sets the role's password, run on the admin connection when a login fails.
  // Holds a SCRAM verifier, so the password never appears in database logs.
  setPasswordSql: string;
}

export function mcpLogin(adminConnectionString: string): McpLogin {
  const url = new URL(adminConnectionString);
  const secret = url.password;
  const password = hmac(secret, "mcp-login-password").toString("hex");
  const salt = hmac(secret, "mcp-login-salt").subarray(0, 16);
  const salted = pbkdf2Sync(password, salt, SCRAM_ITERATIONS, 32, "sha256");
  const storedKey = createHash("sha256")
    .update(hmac(salted, "Client Key"))
    .digest("base64");
  const serverKey = hmac(salted, "Server Key").toString("base64");
  // A pooler names users `<role>.<project>`; keep the suffix.
  url.username = url.username.replace(/^[^.]+/, MCP_LOGIN_ROLE);
  url.password = password;
  return {
    connectionString: url.toString(),
    setPasswordSql: `alter role ${MCP_LOGIN_ROLE} password 'SCRAM-SHA-256$${SCRAM_ITERATIONS}:${salt.toString("base64")}$${storedKey}:${serverKey}'`,
  };
}
