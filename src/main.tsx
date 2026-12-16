import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock3,
  Flame,
  MoonStar,
  Pause,
  Play,
  Power,
  Settings2,
  Sun,
  SunMedium,
  Sunset,
  Sunrise,
  Timer,
  RotateCcw,
  Check,
} from 'lucide-react'
import Landscape from './Landscape'
import icon from './icon.svg'
import './style.css'

type Settings = {
  enabled: boolean
  kelvin: number
  brightness: number
  scheduled: boolean
  start: number
  end: number
  fade: number
  pauseUntil: number
}
const presets = [
  ['Daylight', 6500, 100, Sun],
  ['Focus', 4800, 95, Sunrise],
  ['Reading', 4000, 90, BookOpen],
  ['Evening', 3200, 85, Sunset],
  ['Night', 1600, 60, MoonStar],
] as const
const desktop = isTauri()
const clock = (m: number) =>
  [Math.floor(m / 60), m % 60].map((n) => String(n).padStart(2, '0')).join(':')
const minutes = (value: string) => {
  const [h, m] = value.split(':').map(Number)
  return h * 60 + m
}
const timestamp = () => Math.floor(Date.now() / 1000)

function Toggle({
  enabled,
  label,
  onClick,
}: {
  enabled: boolean
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={label}
      onClick={onClick}
      className="toggle"
    >
      <span />
    </button>
  )
}

function App() {
  const [prefs, setPrefs] = useState<Settings>()
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState('')
  const [page, go] = useState<'home' | 'schedule' | 'settings'>('home')
  const [pauseMenu, setPauseMenu] = useState(false)
  const [now, setNow] = useState(timestamp)
  const [login, setLogin] = useState(false)
  const [draft, setDraft] = useState({
    start: '',
    end: '',
    fade: 30,
    scheduled: false,
  })
  const writes = useRef(0)
  function autostart(enabled?: boolean) {
    invoke<boolean>('autostart', { enabled })
      .then(setLogin)
      .catch((e) => setWarning(String(e)))
  }
  useEffect(() => {
    if (!desktop) {
      setPrefs({
        enabled: true,
        kelvin: 3200,
        brightness: 85,
        scheduled: false,
        start: 1200,
        end: 420,
        fade: 30,
        pauseUntil: 0,
      })
      return
    }
    const changes = listen<Settings>('preferences', (e) => setPrefs(e.payload))
    const errors = listen<string | null>('display-error', (e) =>
      setError(e.payload),
    )
    invoke<[Settings, string | null]>('read_settings')
      .then(([s, e]) => {
        setPrefs(s)
        setError(e)
      })
      .catch((e) => setWarning(String(e)))
    autostart()
    return () => {
      void changes.then((off) => off())
      void errors.then((off) => off())
    }
  }, [])
  useEffect(() => {
    const timer = setInterval(() => setNow(timestamp()), 1000)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        go('home')
        setPauseMenu(false)
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      clearInterval(timer)
      window.removeEventListener('keydown', key)
    }
  }, [])
  if (!prefs) return <main>{warning || 'Opening Emberlight…'}</main>
  const s = prefs
  const save = (patch: Partial<Settings>) => {
    const settings = { ...s, ...patch }
    setPrefs(settings)
    setWarning('')
    setPauseMenu(false)
    if (!desktop) return
    const id = ++writes.current
    invoke('update', { settings }).catch((e) => {
      if (writes.current === id) {
        setWarning(String(e))
        void invoke<[Settings, string | null]>('read_settings').then(
          ([saved]) => setPrefs(saved),
        )
      }
    })
  }
  const paused = s.pauseUntil > now
  const time = new Date(now * 1000)
  const minute = time.getHours() * 60 + time.getMinutes()
  const waiting =
    s.scheduled &&
    (minute - s.start + 1440) % 1440 >= (s.end - s.start + 1440) % 1440
  const remaining = Math.ceil((s.pauseUntil - now) / 60)
  const status = error
    ? 'Unavailable'
    : !s.enabled
      ? 'Filter off'
      : paused
        ? 'Paused · ' + remaining + ' min'
        : waiting
          ? 'Starts at ' + clock(s.start)
          : 'Filter on'
  const selected = presets.find(
    ([, k, b]) => k === s.kelvin && b === s.brightness,
  )?.[0]
  const active = s.enabled && !paused && !waiting && !error
  const change = (patch: Partial<Settings>) =>
    save({ ...patch, enabled: true, pauseUntil: 0 })
  const schedule = () => {
    setDraft({
      start: clock(s.start),
      end: clock(s.end),
      fade: s.fade,
      scheduled: s.scheduled,
    })
    go('schedule')
    setPauseMenu(false)
  }
  return (
    <main onClick={() => pauseMenu && setPauseMenu(false)}>
      <header>
        {page === 'home' ? (
          <>
            <img src={icon} width="29" height="29" alt="" />
            <h1>Emberlight</h1>
            <button
              className="icon"
              title="Preferences"
              aria-label="Preferences"
              onClick={() => go('settings')}
            >
              <Settings2 size={19} />
            </button>
            <Toggle
              label="Enable filter"
              enabled={s.enabled}
              onClick={() => save({ enabled: !s.enabled, pauseUntil: 0 })}
            />
          </>
        ) : (
          <>
            <button
              aria-label="Back"
              className="icon"
              onClick={() => go('home')}
            >
              <ArrowLeft size={20} />
            </button>
            <h1>{page === 'schedule' ? 'Daily schedule' : 'Preferences'}</h1>
          </>
        )}
      </header>
      {warning && <aside role="alert">{warning}</aside>}
      {page === 'home' ? (
        <>
          <section className="landscape" aria-label="Filter status">
            <Landscape kelvin={s.kelvin} brightness={s.brightness} />
            <div className="summary">
              <div
                className={'status' + (active ? ' active' : '')}
                role="status"
              >
                <i />
                {desktop ? status : 'Preview'}
              </div>
              <h2>{selected || 'Custom'}</h2>
            </div>
          </section>
          {error && (
            <aside role="alert">
              {error} <button onClick={() => save({})}>Retry</button>
            </aside>
          )}
          <div className="presets">
            {presets.map(([name, k, b, Icon]) => (
              <button
                key={name}
                title={k + ' K · ' + b + '%'}
                aria-pressed={name === selected}
                onClick={() => change({ kelvin: k, brightness: b })}
              >
                <Icon size={21} />
                {name}
              </button>
            ))}
          </div>
          <div className="controls">
            <label>
              <span>
                <Flame />
                Warmth <output>{s.kelvin} K</output>
              </span>
              <input
                className="warm"
                type="range"
                aria-label="Warmth"
                min={500}
                max={6500}
                step={100}
                value={7000 - s.kelvin}
                aria-valuetext={s.kelvin + ' kelvin'}
                onChange={(e) =>
                  change({ kelvin: 7000 - e.target.valueAsNumber })
                }
              />
            </label>
            <label>
              <span>
                <SunMedium />
                Brightness <output>{s.brightness}%</output>
              </span>
              <input
                className="dim"
                type="range"
                aria-label="Brightness"
                min={20}
                max={100}
                value={s.brightness}
                aria-valuetext={s.brightness + ' percent'}
                onChange={(e) => change({ brightness: e.target.valueAsNumber })}
              />
            </label>
          </div>
          <div className="bottom">
            <button className="row" onClick={schedule}>
              <Clock3 />
              Daily schedule{' '}
              <small>
                {s.scheduled ? clock(s.start) + ' – ' + clock(s.end) : 'Off'}
              </small>
              <ChevronRight />
            </button>
            <div
              className="pause"
              onClick={(e) => e.stopPropagation()}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget))
                  setPauseMenu(false)
              }}
            >
              <button
                className="row"
                disabled={!s.enabled || !!error}
                aria-expanded={pauseMenu}
                onClick={() =>
                  paused ? save({ pauseUntil: 0 }) : setPauseMenu(!pauseMenu)
                }
              >
                {paused ? <Play /> : <Pause />}
                {paused ? 'Resume filter' : 'Pause filter'}
                <small>{paused ? remaining + ' min left' : 'For…'}</small>
                {!paused && <ChevronDown />}
              </button>
              {pauseMenu && (
                <div className="options">
                  {[15, 30, 60, 120].map((m) => (
                    <button
                      key={m}
                      onClick={() => save({ pauseUntil: timestamp() + m * 60 })}
                    >
                      {m < 60
                        ? m + ' minutes'
                        : m === 60
                          ? '1 hour'
                          : '2 hours'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : page === 'schedule' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save({
              ...draft,
              start: minutes(draft.start),
              end: minutes(draft.end),
              ...(draft.scheduled ? { enabled: true, pauseUntil: 0 } : {}),
            })
            go('home')
          }}
        >
          <div className="row">
            <Clock3 />
            Repeat every day
            <div className="spacer" />
            <Toggle
              label="Repeat every day"
              enabled={draft.scheduled}
              onClick={() =>
                setDraft({ ...draft, scheduled: !draft.scheduled })
              }
            />
          </div>
          <p>
            Use {s.kelvin} K at {s.brightness}% brightness during these hours.
            Outside them, your display returns to its normal colors.
          </p>
          {(['start', 'end'] as const).map((key) => (
            <label className="row" key={key}>
              {key === 'start' ? <Sunset /> : <Sunrise />}
              {key === 'start' ? 'Start' : 'End'}
              <input
                type="time"
                required
                value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              />
            </label>
          ))}
          <label className="row">
            <Timer />
            Fade duration
            <select
              value={draft.fade}
              onChange={(e) =>
                setDraft({ ...draft, fade: Number(e.target.value) })
              }
            >
              {[0, 5, 15, 30, 60, 120].map((m) => (
                <option key={m} value={m}>
                  {m ? m + ' min' : 'Instant'}
                </option>
              ))}
            </select>
          </label>
          <p>
            {draft.start === draft.end
              ? 'Choose different start and end times.'
              : 'Fade in after the start time and back out before the end. Times follow your local clock.'}
          </p>
          <button className="primary" disabled={draft.start === draft.end}>
            <Check size={18} />
            Save schedule
          </button>
        </form>
      ) : (
        <section className="preferences">
          <div className="row">
            <Power />
            Open at login
            <div className="spacer" />
            <Toggle
              label="Open at login"
              enabled={login}
              onClick={() => (desktop ? autostart(!login) : setLogin(!login))}
            />
          </div>
          <p>
            Closing the window leaves Emberlight in the tray. Reopen it from
            there or launch the app again.
          </p>
          <button
            className="row"
            onClick={() => {
              save({
                enabled: false,
                scheduled: false,
                pauseUntil: 0,
                kelvin: 3200,
                brightness: 85,
                start: 1200,
                end: 420,
                fade: 30,
              })
              go('home')
            }}
          >
            <RotateCcw />
            Reset filter and schedule
          </button>
          <p>
            Brightness dims the image in software. Your hardware brightness keys
            still work.
          </p>
          <button
            className="row"
            disabled={!desktop}
            onClick={() => invoke('quit')}
          >
            <Power />
            Quit Emberlight
          </button>
          <p>Quitting restores your display colors.</p>
        </section>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
