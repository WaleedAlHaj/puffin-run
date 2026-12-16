/**
 * Timed effects (flight, stun, net slow...) are stored as "ends at" timestamps.
 * While the game is paused the clock keeps running, so on resume every deadline
 * is pushed back by however long the pause lasted. Otherwise pausing would
 * silently eat your flight time.
 */
export function shiftDeadlines<T extends Record<string, number>>(deadlines: T, pausedMs: number, now: number): T {
  const shifted = { ...deadlines };
  for (const key of Object.keys(shifted) as (keyof T)[]) {
    const value = shifted[key] as number;
    // Only deadlines still in the future matter; finished or unset (0 / -Infinity) ones stay as they are.
    if (Number.isFinite(value) && value > now - pausedMs) shifted[key] = (value + pausedMs) as T[keyof T];
  }
  return shifted;
}
