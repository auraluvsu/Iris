import { describe, expect, it } from 'vitest'
import { SCHEMA_VERSION, ensureSchemaVersion, getSchemaVersion, isCardArray, load, save } from './storage'

describe('storage', () => {
  it('returns the fallback for a missing key', () => {
    expect(load('nope', [1])).toEqual([1])
  })

  it('returns the fallback for invalid JSON', () => {
    localStorage.setItem('bad', '{oops')
    expect(load('bad', 'x')).toBe('x')
  })

  it('round-trips values', () => {
    save('k', { a: 1 })
    expect(load('k', null)).toEqual({ a: 1 })
  })

  it('returns the fallback when validation fails', () => {
    save('cards', [{ nope: true }])
    expect(load('cards', [], isCardArray)).toEqual([])
  })

  it('accepts valid cards', () => {
    save('cards', [{ id: 'a', title: 'A' }])
    expect(load('cards', [], isCardArray)).toHaveLength(1)
  })

  it('stamps the schema version once', () => {
    expect(getSchemaVersion()).toBe(0)
    ensureSchemaVersion()
    expect(getSchemaVersion()).toBe(SCHEMA_VERSION)
  })
})
