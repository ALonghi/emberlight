import { useState, useEffect, useRef } from 'react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { listen } from '@tauri-apps/api/event'
import { defaults, reduceSettings, type Settings, type Action } from './model'

export const desktop = isTauri()
const read = () => invoke<[Settings, string | null]>('read_settings')

// This hook is the only bridge between the controls and the system. Running
// the UI in a browser is useful for layout work and never controls a display.
export function usePreferences() {
  const [prefs, setPrefs] = useState<Settings>()
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState('')
  const [login, setLogin] = useState(false)
  const revision = useRef(0)

  function autostart(enabled?: boolean) {
    if (!desktop) return setLogin(enabled ?? false)
    invoke<boolean>('autostart', { enabled })
      .then(setLogin)
      .catch((e) => setWarning(String(e)))
  }

  useEffect(() => {
    if (!desktop) return setPrefs({ ...defaults, enabled: true })
    // A tray action can arrive before the initial read or during a failed
    // save. Invalidate pending reads so they cannot rewind the controls.
    const changes = getCurrentWindow().listen<Settings>(
      'preferences',
      ({ payload }) => {
        revision.current++
        setPrefs(payload)
      },
    )
    const errors = listen<string | null>('display-error', ({ payload }) =>
      setError(payload),
    )
    const initial = revision.current
    Promise.all([changes, errors])
      .then(read)
      .then(([saved, problem]) => {
        if (initial === revision.current) {
          setPrefs(saved)
          setError(problem)
        }
      })
      .catch((e) => setWarning(String(e)))
    autostart()
    return () => {
      void changes.then((off) => off())
      void errors.then((off) => off())
    }
  }, [])

  function dispatch(action: Action) {
    if (!prefs) return
    const settings = reduceSettings(prefs, action)
    setPrefs(settings)
    setWarning('')
    if (!desktop) return
    const id = ++revision.current
    invoke('update', { settings })
      .catch(async (e) => {
        if (id !== revision.current) return
        setWarning(String(e))
        const [saved] = await read()
        if (id === revision.current) setPrefs(saved)
      })
      .catch((e) => setWarning(String(e)))
  }
  return {
    prefs,
    error,
    warning,
    dispatch,
    login,
    autostart,
    quit: () => invoke('quit'),
  }
}
