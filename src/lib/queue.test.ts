import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createNoteQueue, localKV, remember, type NewNote } from './queue'

function memoryKV() {
  const m = new Map<string, string>()
  return {
    failSet: false,
    get: (k: string) => m.get(k) ?? null,
    set(k: string, v: string) { if (this.failSet) throw new Error('voll'); m.set(k, v) },
    remove: (k: string) => { m.delete(k) },
    keys: () => [...m.keys()],
  }
}

let kv: ReturnType<typeof memoryKV>
const write = vi.fn<(n: NewNote) => Promise<void>>()
let q: ReturnType<typeof createNoteQueue>
const texts = (x = q) => x.pending().map(n => n.text)

beforeEach(() => { kv = memoryKV(); write.mockReset().mockResolvedValue(); q = createNoteQueue(kv, write) })

describe('add', () => {
  it('verwirft leeren Text', () => { expect(q.add('  \n ', 'de')).toBeNull(); expect(q.pending()).toEqual([]) })
  it('kürzt Leerraum am Rand', () => { expect(q.add(' Milch ', 'de')!.text).toBe('Milch') })
  it('behält Notizen über einen Neustart', () => { q.add('Milch', 'de'); expect(createNoteQueue(kv, write).pending()).toHaveLength(1) })
  it('zwei Fenster überschreiben sich nicht', () => {
    const a = createNoteQueue(kv, write), b = createNoteQueue(kv, write)
    a.add('eins', 'de'); b.add('zwei', 'de')
    expect(texts(a)).toEqual(['eins', 'zwei'])
  })
  it('beschädigter Speicher bricht den Start nicht ab', () => { kv.set('notizen:queue', '{kaputt'); expect(q.pending()).toEqual([]) })
})

describe('flush', () => {
  it('schreibt alles und leert die Warteschlange', async () => {
    const n = q.add('eins', 'en')!
    expect(await q.flush()).toBe(true)
    expect(write).toHaveBeenCalledExactlyOnceWith(n); expect(q.pending()).toEqual([])
  })
  it('eine abgelehnte Notiz hält die anderen nicht auf', async () => {
    q.add('schlecht', 'de'); q.add('gut', 'de')
    write.mockImplementation(async n => { if (n.text === 'schlecht') throw new Error('nein') })
    expect(await q.flush()).toBe(false); expect(texts()).toEqual(['schlecht'])
  })
  it('eine während flush erfasste Notiz geht nicht verloren', async () => {
    q.add('eins', 'de'); write.mockImplementationOnce(async () => { q.add('zwei', 'de') })
    await q.flush(); expect(texts()).toEqual(['zwei'])
  })
  it('ein flush während eines laufenden nimmt neue Notizen noch mit', async () => {
    q.add('eins', 'de')
    write.mockImplementationOnce(async () => { q.add('zwei', 'de'); void q.flush() })
    expect(await q.flush()).toBe(true); expect(q.pending()).toEqual([])
  })
  it('gleichzeitiges flush schreibt jede Notiz nur einmal', async () => {
    q.add('eins', 'de'); await Promise.all([q.flush(), q.flush()]); expect(write).toHaveBeenCalledTimes(1)
  })
})

describe('Entwurf', () => {
  /** A later start of the app: a new window, none of the earlier ones alive. */
  const nextStart = (alive: string[] = []) => createNoteQueue(kv, write, 'neu').recoverDrafts(alive).map(n => n.text)

  it('wird beim nächsten Start genau einmal gerettet', () => {
    q.setDraft('Reifen', 'de')
    expect(nextStart()).toEqual(['Reifen']); expect(nextStart()).toEqual([]); expect(texts()).toEqual(['Reifen'])
  })
  it('ist nach dem Speichern der Notiz weg', () => {
    q.setDraft('Reifen', 'de'); q.add('Reifen', 'de'); expect(nextStart()).toEqual([])
  })
  it('Speichern in einem Fenster löscht nicht den Entwurf eines anderen', () => {
    const b = createNoteQueue(kv, write, 'b')
    q.setDraft('läuft noch', 'de'); b.add('andere', 'de')
    expect(nextStart()).toEqual(['läuft noch'])
  })
  it('der Entwurf eines noch offenen Fensters wird nicht angefasst', () => {
    const a = createNoteQueue(kv, write, 'a')
    a.setDraft('läuft noch', 'de')
    expect(nextStart(['a'])).toEqual([]); expect(nextStart()).toEqual(['läuft noch'])
  })
  it('getippter und gesprochener Entwurf bestehen nebeneinander', () => {
    q.setDraft('getippt', 'de', 'typed'); q.setDraft('gesprochen', 'de'); q.add('gesprochen', 'de')
    expect(nextStart()).toEqual(['getippt'])
  })
  it('ein geleertes Textfeld hinterlässt keinen Entwurf', () => {
    q.setDraft('x', 'de', 'typed'); q.setDraft('', 'de', 'typed'); expect(nextStart()).toEqual([])
  })
  it('voller Speicher wirft bei add und behält den Entwurf', () => {
    q.setDraft('wichtig', 'de'); kv.failSet = true
    expect(() => q.add('wichtig', 'de')).toThrow()
    expect(nextStart()).toEqual([]); kv.failSet = false
    expect(nextStart()).toEqual(['wichtig'])
  })
  it('voller Speicher stört die laufende Aufnahme nicht', () => {
    kv.failSet = true; expect(() => q.setDraft('Text', 'de')).not.toThrow()
  })
})

describe('gesperrter Speicher', () => {
  beforeEach(() => vi.stubGlobal('localStorage', new Proxy({}, { get() { throw new Error('gesperrt') }, ownKeys() { throw new Error('gesperrt') } })))
  afterEach(() => vi.unstubAllGlobals())
  it('verhindert den Start nicht', () => {
    const blocked = createNoteQueue(localKV, write)
    expect(blocked.pending()).toEqual([]); expect(blocked.recoverDrafts([])).toEqual([])
    expect(() => remember('notizen:lang', 'de')).not.toThrow()
  })
  it('wird beim Speichern einer Notiz gemeldet', () => {
    expect(() => createNoteQueue(localKV, write).add('Text', 'de')).toThrow()
  })
})
