/**
 * Who sent a public application, for the per-sender rate limit. Pure, so it is
 * unit tested.
 */

/** An IPv6 sender usually holds a whole /64, so the limit applies to the /64 */
const ipv6Network = (address: string) => {
  const [head, tail = ""] = address.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = address.includes("::")
    ? [
        ...left,
        ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"),
        ...right,
      ]
    : left;
  return groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ""))
    .join(":");
};

/**
 * Which header carries the sender address. Hosted Supabase sits behind
 * Cloudflare, which sets `cf-connecting-ip` itself; elsewhere a client could set
 * it, so only the hop appended by the proxy is used. `configured` overrides.
 */
export const senderHeader = (
  supabaseUrl: string | undefined,
  configured: string | undefined,
): string => {
  if (configured?.trim()) return configured.trim().toLowerCase();
  return /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/i.test(supabaseUrl ?? "")
    ? "cf-connecting-ip"
    : "x-forwarded-for";
};

const IP_ADDRESS = /^(?:\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f]*:[0-9a-f:.]*)$/i;

/**
 * The sender address: the last value of the trusted header, or else the last
 * `x-forwarded-for` hop.
 */
export const senderAddress = (
  headers: Headers,
  trustedHeader = "cf-connecting-ip",
): string => {
  const read = (name: string) => {
    const value = headers.get(name)?.split(",").at(-1)?.trim();
    return value && IP_ADDRESS.test(value) ? value : undefined;
  };
  const address = read(trustedHeader) ?? read("x-forwarded-for") ?? "unknown";
  // IPv4-mapped IPv6 (::ffff:1.2.3.4) is an IPv4 sender
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return mapped[1];
  return address.includes(":") ? ipv6Network(address) : address;
};

/**
 * The wider network of a sender (IPv6 /48, IPv4 /24): one owner usually holds
 * many addresses inside it, so it has a limit of its own.
 */
export const senderNetwork = (address: string): string =>
  address === "unknown"
    ? address
    : address.includes(":")
      ? address.split(":").slice(0, 3).join(":")
      : address.split(".").slice(0, 3).join(".");
