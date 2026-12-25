// Per-user limits of the SQL tools. Counted in memory, so per function
// instance: enough to stop one user holding the shared connection pool.
export const MAX_CONCURRENT = 2;
export const MAX_PER_MINUTE = 60;
const WINDOW_MS = 60_000;

interface Usage {
  running: number;
  starts: number[];
}

export function createUsageLimiter(now: () => number = Date.now) {
  const users = new Map<string, Usage>();
  return {
    // Returns the function to call when the statement ends, or why it may not
    // start.
    acquire(userId: string): { release: () => void } | { error: string } {
      const current = now();
      const usage = users.get(userId) ?? { running: 0, starts: [] };
      const starts = usage.starts.filter((at) => current - at < WINDOW_MS);
      if (usage.running >= MAX_CONCURRENT) {
        return { error: "Too many queries at once: wait for one to finish." };
      }
      if (starts.length >= MAX_PER_MINUTE) {
        return { error: "Too many queries: wait a minute and try again." };
      }
      const next = { running: usage.running + 1, starts: [...starts, current] };
      users.set(userId, next);
      return {
        release: () => {
          const latest = users.get(userId);
          if (latest) {
            users.set(userId, { ...latest, running: latest.running - 1 });
          }
        },
      };
    },
  };
}
