import { minutes, type scheduleDraft } from './model'

// Put midnight in the middle so a typical evening routine reads as one
// continuous span. Repeat it across both edges for daytime schedules.
export function Timeline({
  draft,
}: {
  draft: ReturnType<typeof scheduleDraft>
}) {
  const start = (minutes(draft.start) + 720) % 1440
  const duration = (minutes(draft.end) - minutes(draft.start) + 1440) % 1440
  const fade = Math.min(draft.fade, duration / 2)
  if (!duration)
    return (
      <div className="timeline" role="alert">
        Choose different start and end times.
      </div>
    )
  const path = (offset: number) => {
    const x = (start + offset) / 4
    const end = x + duration / 4
    return `M${x} 48 L${x + fade / 4} 12 H${end - fade / 4} L${end} 48`
  }
  return (
    <div className="timeline" aria-hidden="true">
      <svg viewBox="0 0 360 60" preserveAspectRatio="none">
        <defs>
          <linearGradient id="fade" x2="0" y2="1">
            <stop stopColor="#ffa05f" stopOpacity=".46" />
            <stop offset="1" stopColor="#ffa05f" stopOpacity=".05" />
          </linearGradient>
        </defs>
        <path d="M0 48H360" stroke="#686770" strokeWidth="1" />
        {Array.from({ length: 25 }, (_, hour) => (
          <path
            key={hour}
            d={`M${hour * 15} 48v${hour % 6 === 0 ? 8 : 4}`}
            stroke="#86838b"
            strokeWidth="1"
          />
        ))}
        {[-1440, 0].map((offset) => (
          <path
            key={offset}
            d={path(offset)}
            fill="url(#fade)"
            stroke="#ffae77"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ))}
      </svg>
      <div>
        {['12:00', '18:00', '00:00', '06:00', '12:00'].map((label, i) => (
          <span key={i}>{label}</span>
        ))}
      </div>
    </div>
  )
}
