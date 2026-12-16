import { useEffect, useState } from 'react'
import { Plug, PlugZap, RefreshCw, Unplug, Zap, ZapOff } from 'lucide-react'
import { POWER_QUEUE, POWER_SOURCES, currentPowerState, formatMinutes, kyivMinutes } from './powerSchedule'
import { POWER_LIVE_SOURCE, POWER_LIVE_STALE_MS, normalizeLiveReading } from './powerLive'

const HOUR_LABELS = [0, 3, 6, 9, 12, 15, 18, 21, 24]
const STATE_ICONS = { on: Zap, off: ZapOff, maybe: PlugZap }

function isStaleReading(reading) {
  return Boolean(reading) && Date.now() - reading.checkedAt.getTime() > POWER_LIVE_STALE_MS
}

export default function PowerTimeline({ text, refreshKey, onSource }) {
  const [feed, setFeed] = useState({ schedule: null, status: 'loading' })
  const [live, setLive] = useState({ reading: null, status: POWER_LIVE_SOURCE ? 'loading' : 'unconfigured' })

  useEffect(() => {
    if (!POWER_LIVE_SOURCE) return undefined
    let isActive = true
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)])

    POWER_LIVE_SOURCE.load(signal)
      .then((reading) => {
        const normalized = normalizeLiveReading(reading)
        if (isActive) setLive({ reading: normalized, status: 'ready', isStale: isStaleReading(normalized) })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        console.warn(`Live power source failed: ${POWER_LIVE_SOURCE.name}.`, error)
        // Keep the last reading; it turns stale on its own once it ages out.
        if (isActive) setLive((previous) => ({ ...previous, status: previous.reading ? 'ready' : 'error', isStale: isStaleReading(previous.reading) }))
      })

    return () => {
      isActive = false
      controller.abort()
    }
  }, [refreshKey])

  useEffect(() => {
    let isActive = true
    const controller = new AbortController()

    const load = async () => {
      for (const source of POWER_SOURCES) {
        try {
          const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)])
          const schedule = await source.load(signal)
          if (isActive) {
            setFeed({ schedule, status: 'ready' })
            onSource(source.name)
          }
          return
        } catch (error) {
          if (controller.signal.aborted) return
          console.warn(`Power schedule source failed: ${source.name}.`, error)
        }
      }
      // Keep showing the last good schedule if a refresh fails.
      if (isActive) setFeed((previous) => ({ ...previous, status: previous.schedule ? 'ready' : 'error' }))
    }

    void load()
    return () => {
      isActive = false
      controller.abort()
    }
  }, [refreshKey, onSource])

  const now = kyivMinutes()
  const schedule = feed.schedule
  const today = schedule?.today
  const isEmergency = today?.status === 'EmergencyShutdowns'
  const hasTimeline = today && !isEmergency && today.segments.length > 0
  const current = hasTimeline ? currentPowerState(schedule, now) : null

  let headline
  let detail
  let tone = 'neutral'
  if (feed.status === 'loading') headline = text.powerLoading
  else if (!schedule) headline = text.powerUnavailable
  else if (isEmergency) { headline = text.powerEmergency; detail = text.powerEmergencyDetail; tone = 'off' }
  else if (!hasTimeline) { headline = text.powerWaiting }
  else if (current) {
    headline = text.powerStates[current.state]
    detail = `${text.powerUntil} ${formatMinutes(current.until)}`
    tone = current.state
  }
  const ScheduleIcon = STATE_ICONS[tone] ?? Plug

  // Live (measured) state leads the row; the schedule is DTEK's plan, which reality can differ from.
  const reading = live.reading
  const isLiveStale = reading && live.isStale
  let liveTone = 'neutral'
  let liveHeadline
  let liveDetail
  if (live.status === 'unconfigured') liveHeadline = text.powerLiveNotConnected
  else if (live.status === 'loading') liveHeadline = text.powerLoading
  else if (!reading) liveHeadline = text.powerLiveUnavailable
  else if (isLiveStale) {
    liveHeadline = text.powerStates[reading.state]
    liveDetail = `${text.powerLastReading} ${formatMinutes(kyivMinutes(reading.checkedAt))}`
  } else {
    liveTone = reading.state
    liveHeadline = text.powerStates[reading.state]
    liveDetail = reading.since
      ? `${text.powerSince} ${formatMinutes(kyivMinutes(reading.since))}`
      : `${text.powerChecked} ${formatMinutes(kyivMinutes(reading.checkedAt))}`
  }
  const LiveIcon = live.status === 'unconfigured' ? Unplug : STATE_ICONS[liveTone] ?? Plug

  return (
    <section className="panel power-panel" aria-label={text.powerTitle}>
      <div className={`power-live is-${liveTone}`} role="status" aria-live="polite">
        {live.status === 'loading' ? <RefreshCw className="power-live-icon spin" aria-hidden="true" /> : <LiveIcon className="power-live-icon" aria-hidden="true" />}
        <div className="power-live-copy">
          <span className="power-label">{text.powerLive}</span>
          <strong>{liveHeadline}</strong>
          {liveDetail && <span className="power-detail">{liveDetail}</span>}
        </div>
      </div>

      <div className="power-schedule">
        <div className="power-schedule-head" role="status" aria-live="polite">
          <span className="power-label">{text.powerSchedule} · {text.powerQueue} {POWER_QUEUE}</span>
          <span className={`power-schedule-state is-${tone}`}>
            {feed.status === 'loading' ? <RefreshCw className="spin" aria-hidden="true" /> : <ScheduleIcon aria-hidden="true" />}
            {headline}{detail && ` ${detail}`}
          </span>
        </div>

        {hasTimeline && (
          <div className="power-timeline">
            <div className="power-bar" role="img" aria-label={today.segments.map((segment) => `${formatMinutes(segment.start)}–${formatMinutes(segment.end)} ${text.powerStates[segment.state]}`).join(', ')}>
              {today.segments.map((segment) => (
                <span
                  key={segment.start}
                  className={`power-segment is-${segment.state}${segment.start <= now && now < segment.end ? ' is-current' : ''}`}
                  style={{ left: `${(segment.start / 1440) * 100}%`, width: `${((segment.end - segment.start) / 1440) * 100}%` }}
                />
              ))}
              <span className="power-now" style={{ left: `clamp(2px, ${(now / 1440) * 100}%, calc(100% - 2px))` }} aria-hidden="true" />
            </div>
            <div className="power-hours" aria-hidden="true">
              {HOUR_LABELS.map((hour) => (
                <span key={hour} style={{ left: `${(hour / 24) * 100}%` }}>{String(hour).padStart(2, '0')}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
