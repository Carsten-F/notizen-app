import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createNoteQueue, type NewNote } from './queue'

function memoryKV() {
  const m = new Map<string, string>()
  return {
    failSet: false,
    get: (k: string) => m.get(k) ?? null,
    set(k: string, v: string) { if (this.failSet) throw new Error('voll'); m.set(k, v) },
    remove: (k: string) => { m.delete(k) },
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
  it('wird genau einmal gerettet', () => {
    q.setDraft('Reifen', 'de'); expect(q.recoverDraft()!.text).toBe('Reifen'); expect(q.recoverDraft()).toBeNull()
    expect(q.pending()).toHaveLength(1)
  })
  it('ist nach dem Speichern der Notiz weg', () => {
    q.setDraft('Reifen', 'de'); q.add('Reifen', 'de'); expect(q.recoverDraft()).toBeNull()
  })
  it('voller Speicher wirft bei add und behält den Entwurf', () => {
    q.setDraft('wichtig', 'de'); kv.failSet = true
    expect(() => q.add('wichtig', 'de')).toThrow(); kv.failSet = false
    expect(q.recoverDraft()!.text).toBe('wichtig')
  })
  it('voller Speicher stört die laufende Aufnahme nicht', () => {
    kv.failSet = true; expect(() => q.setDraft('Text', 'de')).not.toThrow()
  })
})
