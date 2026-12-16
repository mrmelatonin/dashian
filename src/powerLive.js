// Live (measured) power state at home, as opposed to the DTEK schedule in powerSchedule.js.
//
// No source is wired up yet. To add one, set POWER_LIVE_SOURCE to an object:
//
//   {
//     name: 'Display name for the fine print',
//     load: async (signal) => ({
//       state: 'on' | 'off',       // required
//       since: Date | null,        // when the current state began, if the source knows
//       checkedAt: Date,           // when the source last confirmed the state
//     }),
//   }
//
// load() must honour the AbortSignal and throw on any failure; the indicator then shows "unavailable".
// A reading older than POWER_LIVE_STALE_MS is shown as stale rather than trusted.

export const POWER_LIVE_SOURCE = null

export const POWER_LIVE_STALE_MS = 10 * 60 * 1000

export function normalizeLiveReading(reading) {
  if (!reading || (reading.state !== 'on' && reading.state !== 'off')) {
    throw new Error('Live power source returned an unknown state.')
  }
  const toDate = (value) => (value ? new Date(value) : null)
  const checkedAt = toDate(reading.checkedAt) ?? new Date()
  if (Number.isNaN(checkedAt.getTime())) throw new Error('Live power source returned an invalid time.')
  const since = toDate(reading.since)
  return { state: reading.state, since: since && !Number.isNaN(since.getTime()) ? since : null, checkedAt }
}
