import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startDictation, type EndReason, type Lang } from './dictation'

/** Every restart creates a new recogniser; `fake` always talks to the latest one. */
class FakeRecognition {
  static last: FakeRecognition
  static starts = 0
  lang = ''; interimResults = false; continuous = false
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null = null
  onerror: ((e: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  start() { FakeRecognition.last = this; FakeRecognition.starts++ }
  stop() {}
}
const fake = {
  emit: (...parts: string[]) => FakeRecognition.last.onresult?.({ results: parts.map(transcript => [{ transcript }]) }),
  end: () => FakeRecognition.last.onend?.(),
  error: (error: string) => FakeRecognition.last.onerror?.({ error }),
  get starts() { return FakeRecognition.starts },
  get lang() { return FakeRecognition.last.lang },
}

const onText = vi.fn<(t: string) => void>()
const onEnd = vi.fn<(r: { text: string; reason: EndReason }) => void>()
const start = (o: { lang?: Lang } = {}) => startDictation({ lang: o.lang ?? 'de', onText, onEnd, Ctor: FakeRecognition })

beforeEach(() => { onText.mockClear(); onEnd.mockClear(); FakeRecognition.starts = 0 })
afterEach(() => vi.useRealTimers())

describe('startDictation', () => {
  it('meldet den mitlaufenden Text aus mehreren Teilen', () => {
    start(); fake.emit('Reifen', ' wechseln')
    expect(onText).toHaveBeenLastCalledWith('Reifen wechseln')
  })
  it('klebt Teile ohne Leerzeichen nicht zusammen', () => {
    start(); fake.emit('Reifen wechseln', 'bis Freitag')
    expect(onText).toHaveBeenLastCalledWith('Reifen wechseln bis Freitag')
  })
  it('startet nach einer Sprechpause still neu und behält den Text', () => {
    const d = start(); fake.emit('Reifen wechseln'); fake.end()
    fake.emit('bis Freitag'); d.stop(); fake.end()
    expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: 'Reifen wechseln bis Freitag', reason: 'user' })
  })
  it('no-speech beendet die Aufnahme nicht', () => {
    start(); fake.error('no-speech'); fake.end()
    expect(onEnd).not.toHaveBeenCalled()
    expect(fake.starts).toBe(2)
  })
  it('meldet ein verweigertes Mikrofon', () => {
    start(); fake.error('not-allowed'); fake.end()
    expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: '', reason: 'denied' })
  })
  it('scheitert der Neustart, bleibt der erkannte Text erhalten', () => {
    start(); fake.emit('Hallo'); fake.end(); fake.error('not-allowed'); fake.end()
    expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: 'Hallo', reason: 'interrupted' })
  })
  it.each(['service-not-allowed', 'language-not-supported', 'audio-capture', 'network'])('%s heißt nicht verfügbar', code => {
    start(); fake.error(code); fake.end()
    expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: '', reason: 'unavailable' })
  })
  it.each(['service-not-allowed', 'network'])('%s nach erkanntem Text heißt unterbrochen', code => {
    start(); fake.emit('Hallo'); fake.error(code); fake.end()
    expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: 'Hallo', reason: 'interrupted' })
  })
  it('endet auch, wenn der Browser nach stop() kein onend liefert', () => {
    vi.useFakeTimers()
    const d = start(); fake.emit('Hallo'); d.stop(); vi.advanceTimersByTime(1500)
    expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: 'Hallo', reason: 'user' })
  })
  it('gibt nach drei sofort endenden Sitzungen ohne Text auf', () => {
    vi.useFakeTimers()
    start(); fake.end(); fake.end(); fake.end()
    expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: '', reason: 'interrupted' })
  })
  it('wirft start(), endet die Aufnahme statt zu hängen', () => {
    class Throwing extends FakeRecognition { override start() { throw new Error('busy') } }
    startDictation({ lang: 'de', onText, onEnd, Ctor: Throwing })
    expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: '', reason: 'unavailable' })
  })
  it('setzt die Sprache', () => {
    start({ lang: 'en' }); expect(fake.lang).toBe('en-US')
  })
})
