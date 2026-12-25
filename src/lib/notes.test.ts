import { describe, expect, it } from 'vitest'
import { mergeNotes } from './notes'
import type { NewNote } from './queue'

const n = (id: string, day: number): NewNote => ({ id, text: id, lang: 'de', created_at: `2026-12-${day}T08:00:00.000Z` })

describe('mergeNotes', () => {
  it('ordnet neueste zuerst, auch über beide Listen', () => {
    expect(mergeNotes([n('a', 10), n('c', 12)], [n('b', 11)]).map(x => x.id)).toEqual(['c', 'b', 'a'])
  })
  it('vergleicht Zeitpunkte auch bei verschiedener Schreibweise', () => {
    const remote = { ...n('a', 10), created_at: '2026-12-10T10:00:00+00:00' }
    const local = { ...n('b', 10), created_at: '2026-12-10T10:00:00.500Z' }
    expect(mergeNotes([remote], [local]).map(x => x.id)).toEqual(['b', 'a'])
  })
  it('kennzeichnet wartende Notizen', () => {
    expect(mergeNotes([], [n('a', 10)])[0].pending).toBe(true)
  })
  it('zeigt eine schon gespeicherte Notiz nur einmal', () => {
    expect(mergeNotes([n('a', 10)], [n('a', 10)])).toEqual([{ ...n('a', 10), pending: false }])
  })
})
