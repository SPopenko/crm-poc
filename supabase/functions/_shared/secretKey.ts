type ReadEnv = (name: string) => string | undefined;

/**
 * The key the functions use for privileged database, auth and storage calls:
 * the project's default secret key, or the service role key where the platform
 * provides no secret keys (self-hosted or older CLI).
 */
export const getSecretKey = (
  readEnv: ReadEnv = (name) => Deno.env.get(name),
): string => {
  const secretKeys = readEnv("SUPABASE_SECRET_KEYS");
  return (
    (secretKeys ? JSON.parse(secretKeys)["default"] : undefined) ??
    readEnv("SUPABASE_SERVICE_ROLE_KEY") ??
    ""
  );
};
