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
 * The address set by the platform: `cf-connecting-ip`, or else the last
 * `x-forwarded-for` hop.
 */
export const senderAddress = (headers: Headers): string => {
  const address =
    headers.get("cf-connecting-ip")?.trim() ||
    headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ||
    "unknown";
  // IPv4-mapped IPv6 (::ffff:1.2.3.4) is an IPv4 sender
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return mapped[1];
  return address.includes(":") ? ipv6Network(address) : address;
};
