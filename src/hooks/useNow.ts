import { useEffect, useState } from 'react'

/**
 * A clock that ticks on an interval.
 *
 * The table is full of relative timestamps ("3 hours ago", "in 2 days"). Those
 * are derived during render, so something has to nudge the tree occasionally or
 * they slowly go stale on a console left open all shift.
 *
 * @param intervalMs how often to tick. 0 freezes the clock, which is handy in
 * tests that want a fixed `now`.
 */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (intervalMs <= 0) return

    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])

  return now
}
