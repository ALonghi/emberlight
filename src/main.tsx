import { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  clock,
  defaults,
  scheduleDraft,
  filterStatus,
  type Action,
} from './model'
import { desktop, usePreferences } from './usePreferences'
import {
  Pin,
  X,
  PanelsTopLeft,
  ArrowUpRight,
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
  LogIn,
  Settings2,
  Sun,
  SunMedium,
  Sunset,
  Sunrise,
  Timer,
  RotateCcw,
} from 'lucide-react'
import { Timeline } from './Timeline'
import Landscape from './Landscape'
import icon from './icon.svg'
import './style.css'

import { getCurrentWindow } from '@tauri-apps/api/window'
import { invoke } from '@tauri-apps/api/core'

const compact = desktop
  ? getCurrentWindow().label === 'quick'
  : location.hash === '#quick'
const hidePanel = () => {
  if (desktop) void invoke('hide_panel')
  else location.replace('/')
}
const presets = [
  ['Daylight', 6500, 100, Sun],
  ['Focus', 4800, 95, Sunrise],
  ['Reading', 4000, 90, BookOpen],
  ['Evening', 3200, 85, Sunset],
  ['Night', 1600, 60, MoonStar],
] as const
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
  const { prefs, error, warning, dispatch, login, autostart, quit } =
    usePreferences()
  const [page, go] = useState<'home' | 'schedule' | 'settings'>('home')
  const [pinned, pin] = useState(false)
  // Keep a pinned widget alive when focus moves to another app. A normal
  // dropdown should dismiss without stealing the next click.
  useEffect(() => {
    if (!desktop || !compact || pinned) return
    window.addEventListener('blur', hidePanel)
    return () => window.removeEventListener('blur', hidePanel)
  }, [pinned])
  const [pauseMenu, setPauseMenu] = useState(false)
  const [now, setNow] = useState(timestamp)
  const [draft, setDraft] = useState(() => scheduleDraft(defaults))
  useEffect(() => {
    const timer = setInterval(() => setNow(timestamp()), 1000)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (compact) return hidePanel()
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
  const save = (action: Action) => {
    setPauseMenu(false)
    dispatch(action)
  }
  const time = new Date(now * 1000)
  const minute = time.getHours() * 60 + time.getMinutes()
  const status = filterStatus(s, now, minute, error)
  const paused = status.kind === 'paused'
  const active = status.kind === 'active'
  const selected = presets.find(
    ([, k, b]) => k === s.kelvin && b === s.brightness,
  )?.[0]
  const change = (values: Extract<Action, { type: 'adjust' }>['values']) =>
    save({ type: 'adjust', values })
  const schedule = () => {
    setDraft(scheduleDraft(s))
    go('schedule')
    setPauseMenu(false)
  }
  return (
    <main
      className={compact ? 'quick' : undefined}
      onClick={() => pauseMenu && setPauseMenu(false)}
    >
      {!compact && (
        <header>
          {page === 'home' ? (
            <>
              <img src={icon} width="29" height="29" alt="" />
              <h1>Emberlight</h1>
              <button
                className="icon"
                aria-label="Quick controls"
                title="Quick controls"
                onClick={() =>
                  desktop
                    ? void invoke('quick_controls')
                    : location.replace('/?panel#quick')
                }
              >
                <PanelsTopLeft size={18} />
              </button>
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
                onClick={() => save({ type: 'toggle' })}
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
      )}
      {warning && <aside role="alert">{warning}</aside>}
      {page === 'home' ? (
        <>
          <section className="landscape" aria-label="Filter status">
            {compact && (
              <>
                <div
                  className="grip"
                  data-tauri-drag-region
                  title="Drag to move"
                />
                <Toggle
                  label="Enable filter"
                  enabled={s.enabled}
                  onClick={() => save({ type: 'toggle' })}
                />
              </>
            )}
            <Landscape kelvin={s.kelvin} brightness={s.brightness} />
            <div className="summary">
              <div
                className={'status' + (active ? ' active' : '')}
                role="status"
              >
                {desktop ? status.label : 'Preview'}
              </div>
              <h2>{selected || 'Custom'}</h2>
            </div>
          </section>
          {error && (
            <aside role="alert">
              {error}{' '}
              <button onClick={() => save({ type: 'retry' })}>Retry</button>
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
          {compact ? (
            <footer>
              <button
                className="row"
                disabled={!s.enabled || !!error}
                onClick={() =>
                  save(
                    paused
                      ? { type: 'resume' }
                      : { type: 'pause', until: timestamp() + 900 },
                  )
                }
              >
                {paused ? <Play /> : <Pause />}
                {paused ? 'Resume' : 'Pause 15 min'}
              </button>
              <button
                className="icon"
                title={pinned ? 'Unpin' : 'Keep on top'}
                aria-label="Pin widget"
                aria-pressed={pinned}
                onClick={() => pin((value) => !value)}
              >
                <Pin size={17} />
              </button>
              <button
                className="icon"
                title="Open Emberlight"
                aria-label="Open Emberlight"
                onClick={() => {
                  if (desktop) void invoke('open_main')
                  else location.replace('/')
                }}
              >
                <ArrowUpRight size={20} />
              </button>
              <button
                className="icon"
                title="Hide controls"
                aria-label="Hide controls"
                onClick={hidePanel}
              >
                <X size={18} />
              </button>
            </footer>
          ) : (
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
                    paused ? save({ type: 'resume' }) : setPauseMenu(!pauseMenu)
                  }
                >
                  {paused ? <Play /> : <Pause />}
                  {paused ? 'Resume filter' : 'Pause filter'}
                  {paused ? (
                    <small>{status.remaining} min left</small>
                  ) : (
                    <div className="spacer" />
                  )}
                  {!paused && <ChevronDown />}
                </button>
                {pauseMenu && (
                  <div className="options">
                    {[15, 30, 60, 120].map((m) => (
                      <button
                        key={m}
                        onClick={() =>
                          save({ type: 'pause', until: timestamp() + m * 60 })
                        }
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
          )}
        </>
      ) : page === 'schedule' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save({ type: 'schedule', draft })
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
          <Timeline draft={draft} />
          <div className="times">
            {(['start', 'end'] as const).map((key) => (
              <label className="row" key={key}>
                {key === 'start' ? <Sunset /> : <Sunrise />}
                {key === 'start' ? 'Start' : 'End'}
                <input
                  type="time"
                  required
                  value={draft[key]}
                  onChange={(e) =>
                    setDraft({ ...draft, [key]: e.target.value })
                  }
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
          </div>
          <p>
            {draft.scheduled
              ? `Your screen fades to ${s.kelvin} K at ${s.brightness}% brightness, then returns to normal by ${draft.end}.`
              : 'Turn on the schedule to use these hours. Otherwise the filter stays in manual mode.'}
          </p>
          <button className="primary" disabled={draft.start === draft.end}>
            Save schedule
          </button>
        </form>
      ) : (
        <section className="preferences">
          <div className="row">
            <LogIn />
            Open at login
            <div className="spacer" />
            <Toggle
              label="Open at login"
              enabled={login}
              onClick={() => autostart(!login)}
            />
          </div>
          <p>
            Emberlight keeps running when you close this window. Open it again
            from the tray or app launcher.
          </p>
          <button
            className="row"
            onClick={() => {
              save({ type: 'reset' })
              go('home')
            }}
          >
            <RotateCcw />
            Reset filter and schedule
          </button>
          <p>
            Restores the Evening preset and turns off the filter and schedule.
          </p>
          <button className="row" disabled={!desktop} onClick={quit}>
            <Power />
            Quit Emberlight
          </button>
          <p>Your display returns to its usual colors when you quit.</p>
        </section>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
