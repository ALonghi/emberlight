import { memo } from 'react'
// An original cut-paper landscape. The sun follows the temperature slider.
function Landscape({
  kelvin,
  brightness,
}: {
  kelvin: number
  brightness: number
}) {
  const day = (kelvin - 500) / 6000
  const altitude = 94 - day * 56
  const mix = (night: number[], daylight: number[]) =>
    'rgb(' +
    night.map((v, i) => Math.round(v + (daylight[i] - v) * day)).join(',') +
    ')'
  const gold = mix([255, 78, 52], [255, 242, 193])
  const peak = mix([67, 29, 53], [57, 128, 172])
  const horizon = mix([230, 56, 46], [255, 216, 157])
  return (
    <svg
      className="scene"
      viewBox="0 0 396 144"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ filter: 'brightness(' + (0.65 + brightness * 0.004) + ')' }}
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor={peak} />
          <stop offset=".66" stopColor={horizon} />
          <stop offset="1" stopColor={gold} />
        </linearGradient>
        <radialGradient id="light">
          <stop stopColor="#fff7b2" stopOpacity=".93" />
          <stop offset=".38" stopColor={gold} stopOpacity=".72" />
          <stop offset="1" stopColor={horizon} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="water" x2="0" y2="1">
          <stop stopColor={gold} />
          <stop offset="1" stopColor={peak} />
        </linearGradient>
        <linearGradient id="shade">
          <stop stopColor="#201622" stopOpacity=".94" />
          <stop offset=".32" stopColor="#25182a" stopOpacity=".45" />
          <stop offset=".64" stopColor="#281827" stopOpacity="0" />
        </linearGradient>
        <path
          id="fir"
          d="M0 0l-2 7 1-.5-2 5 1.5-.5-3 6 2-1-3 6 5-1v3h1v-3l5 1-3-6 2 1-3-6 1.5.5-2-5 1 .5Z"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0h396v144H0z" />
      <circle cx="290" cy={altitude} r="139" fill="url(#light)" />
      <g fill="#fff8d9" opacity={1 - day}>
        {Array.from({ length: 38 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 179) % 397}
            cy={(i ** 3 * 13) % 69}
            r={i % 3 === 0 ? 0.85 : 0.52}
          />
        ))}
        <path d="M216 21l1 4 4 1-4 1-1 4-1-4-4-1 4-1zm151-12 1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />
      </g>
      <circle cx="290" cy={altitude} r="29" fill="#fff3bd" />
      <g fill="#ffe7b8" opacity=".43">
        <path d="M208 56l21-2 6-2 8 1 6-1 14 3 9 1zm100-16 21-2 8-3 10 1 14 3 23 1zM126 31l28-3 18 1 14 2z" />
      </g>
      <path
        fill={mix([132, 48, 57], [93, 124, 154])}
        d="M0 72l55-17 35 8 29-8 39 11 27-3 17 6 23-8 10 4 6-1 32 17 25 7 16-11 16-5 22-12 9 2 35-13v60H0z"
      />
      <path
        fill={mix([97, 36, 54], [81, 85, 114])}
        d="M0 75l37-11 33 9 55-6 19 9 12 2 16 7 42-11 14 4 10 1 29 12 14 4h25l12-6 16-4 28-13 6 1 28-10v40H0z"
      />
      <path fill="url(#water)" d="M0 98h396v46H0z" />
      <g strokeLinecap="round">
        {Array.from({ length: 52 }, (_, i) => {
          const y = 99 + i * 0.91
          const x = 290 + Math.sin(i * 15) * i * 0.32
          const w = 4 + ((i * 13) % 19)
          return (
            <path
              key={i}
              d={`M${x - w} ${y}h${w * 2}`}
              stroke={i % 3 === 0 ? '#fff3ca' : gold}
              strokeWidth=".85"
              opacity={1 - i * 0.015}
            />
          )
        })}
      </g>
      <path
        fill="#472a40"
        d="M0 83l94-22 60 22 23 1 28 11 29 3 26 6H0zm304 20 35-10 16-2 23-9 18-9v27z"
      />
      <path
        fill="#302237"
        d="M0 81l99-1 50 13 22 1 35 12 38 7H0zm396 10-36 13-40 8h76z"
      />
      <path fill="url(#shade)" d="M0 0h396v144H0z" />
      <g fill="#201c29">
        <path d="M0 85l27 7 32-2 66 22 50 5 20 9 38 5 22 13H0zm396 14-23 13-14 2-16 11-20 2-28 17h101z" />
        {Array.from({ length: 78 }, (_, i) => {
          const x = i < 55 ? i * 3.92 : 396 - (i - 55) * 3.2
          const y = i < 55 ? 92 + x * 0.21 : 103 + (396 - x) * 0.47
          const h =
            (i < 55 ? 1 - x / 270 : 1 - (396 - x) / 90) * (11 + ((i * 33) % 28))
          return (
            <use
              key={i}
              href="#fir"
              transform={`translate(${x} ${y - h}) scale(${h / 21})`}
            />
          )
        })}
      </g>
    </svg>
  )
}

// Clock ticks should leave the SVG tree alone while its two inputs are stable.
export default memo(Landscape)
