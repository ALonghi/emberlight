import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  defaults,
  reduceSettings,
  filterStatus,
  scheduleDraft,
} from '../src/model.ts'

const night = Object.freeze({ ...defaults, scheduled: true, enabled: true })
test('schedule boundaries are start-inclusive and end-exclusive', () => {
  for (const [minute, expected] of [
    [1199, 'waiting'],
    [1200, 'active'],
    [0, 'active'],
    [419, 'active'],
    [420, 'waiting'],
  ]) {
    assert.equal(filterStatus(night, 0, minute, null).kind, expected)
  }
})
test('manual adjustments preserve hours, resume and leave the input untouched', () => {
  const paused = Object.freeze(
    reduceSettings(night, { type: 'pause', until: 100 }),
  )
  assert.equal(filterStatus(paused, 99, 0, null).remaining, 1)
  assert.equal(filterStatus(paused, 100, 0, null).kind, 'active')
  const changed = reduceSettings(paused, {
    type: 'adjust',
    values: { kelvin: 500 },
  })
  assert.deepEqual(changed, { ...night, kelvin: 500 })
  assert.equal(paused.pauseUntil, 100)
})
test('draft round trips all local minutes including midnight', () => {
  for (let start = 0; start < 1440; start++) {
    const s = { ...night, start, end: (start + 60) % 1440 }
    assert.deepEqual(
      reduceSettings(s, { type: 'schedule', draft: scheduleDraft(s) }),
      s,
    )
  }
})
test('disabled, failed and reset states take precedence', () => {
  const off = reduceSettings(night, { type: 'toggle' })
  assert.equal(filterStatus(off, 0, 0, null).kind, 'off')
  assert.equal(filterStatus(night, 0, 0, 'busy').kind, 'error')
  assert.deepEqual(reduceSettings(night, { type: 'reset' }), defaults)
})
