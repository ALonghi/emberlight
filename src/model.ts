export type Settings = Readonly<{
  enabled: boolean
  kelvin: number
  brightness: number
  scheduled: boolean
  start: number
  end: number
  fade: number
  pauseUntil: number
}>

export const defaults: Settings = {
  enabled: false,
  kelvin: 3200,
  brightness: 85,
  scheduled: false,
  start: 20 * 60,
  end: 7 * 60,
  fade: 30,
  pauseUntil: 0,
}

export const clock = (m: number) =>
  [Math.floor(m / 60), m % 60].map((n) => String(n).padStart(2, '0')).join(':')

export const minutes = (value: string) => {
  const [hour, minute] = value.split(':').map(Number)
  return hour * 60 + minute
}

// Keep HTML time strings in the draft. Until Save, a partial edit should
// never affect the running schedule or overwrite a tray action.
export const scheduleDraft = (s: Settings) => ({
  start: clock(s.start),
  end: clock(s.end),
  fade: s.fade,
  scheduled: s.scheduled,
})

type Adjustment = Partial<Pick<Settings, 'kelvin' | 'brightness'>>
export type Action =
  | { type: 'toggle' | 'reset' | 'resume' | 'retry' }
  | { type: 'pause'; until: number }
  | { type: 'adjust'; values: Adjustment }
  | { type: 'schedule'; draft: ReturnType<typeof scheduleDraft> }

// Each action returns a complete immutable snapshot. In particular, changing
// a preset deliberately resumes a paused filter, but keeps its daily hours.
export function reduceSettings(s: Settings, action: Action): Settings {
  switch (action.type) {
    case 'toggle':
      return { ...s, enabled: !s.enabled, pauseUntil: 0 }
    case 'reset':
      return defaults
    case 'resume':
      return { ...s, pauseUntil: 0 }
    case 'retry':
      return s
    case 'pause':
      return { ...s, pauseUntil: action.until }
    case 'adjust':
      return { ...s, ...action.values, enabled: true, pauseUntil: 0 }
    case 'schedule': {
      const { start, end, fade, scheduled } = action.draft
      return {
        ...s,
        start: minutes(start),
        end: minutes(end),
        fade,
        scheduled,
        enabled: scheduled || s.enabled,
        pauseUntil: scheduled ? 0 : s.pauseUntil,
      }
    }
  }
}

// The UI only needs to know whether the window is open. Rust owns the
// continuous fade curve so a hidden or suspended webview can't interrupt it.
export function filterStatus(
  s: Settings,
  now: number,
  minute: number,
  error: string | null,
) {
  if (error) return { kind: 'error', label: 'Unavailable' } as const
  if (!s.enabled) return { kind: 'off', label: 'Filter off' } as const
  if (s.pauseUntil > now) {
    const remaining = Math.ceil((s.pauseUntil - now) / 60)
    return {
      kind: 'paused',
      label: `Paused · ${remaining} min`,
      remaining,
    } as const
  }
  const sinceStart = (time: number) => (time - s.start + 1440) % 1440
  if (s.scheduled && sinceStart(minute) >= sinceStart(s.end)) {
    return { kind: 'waiting', label: 'Starts at ' + clock(s.start) } as const
  }
  return { kind: 'active', label: 'Filter on' } as const
}
