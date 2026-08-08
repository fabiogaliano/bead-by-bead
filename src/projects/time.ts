const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "2 days ago". Coarse on purpose — the exact minute is never the question. */
export function relativeTime(at: number): string {
  const elapsed = Date.now() - at;
  if (elapsed < MINUTE) return 'just now';
  if (elapsed < HOUR) {
    const n = Math.floor(elapsed / MINUTE);
    return `${n} min ago`;
  }
  if (elapsed < DAY) {
    const n = Math.floor(elapsed / HOUR);
    return n === 1 ? 'an hour ago' : `${n} hours ago`;
  }
  const n = Math.floor(elapsed / DAY);
  if (n === 1) return 'yesterday';
  if (n < 30) return `${n} days ago`;
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
