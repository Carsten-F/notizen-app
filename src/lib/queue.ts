import type { Lang } from './dictation'

/** created_at is the moment of capture, not of upload. */
export type NewNote = { id: string; text: string; lang: Lang; created_at: string }
export type KV = { get(key: string): string | null; set(key: string, v: string): void; remove(key: string): void }

// set() throws when storage is full or blocked; callers must not report "saved" then.
export const localKV: KV = {
  get: key => localStorage.getItem(key),
  set: (key, v) => localStorage.setItem(key, v),
  remove: key => localStorage.removeItem(key),
}

const QUEUE = 'notizen:queue'
const DRAFT = 'notizen:draft'

/** Reads and writes storage on every access and caches nothing, so two open windows do not overwrite each other. */
export function createNoteQueue(kv: KV, write: (n: NewNote) => Promise<void>) {
  let running: Promise<boolean> | null = null
  let again = false

  function pending(): NewNote[] {
    try { return JSON.parse(kv.get(QUEUE) ?? '[]') } catch { return [] }
  }

  function add(text: string, lang: Lang): NewNote | null {
    const trimmed = text.trim()
    if (!trimmed) return null
    const note = { id: crypto.randomUUID(), text: trimmed, lang, created_at: new Date().toISOString() }
    kv.set(QUEUE, JSON.stringify([...pending(), note]))
    kv.remove(DRAFT)
    return note
  }

  async function run(): Promise<boolean> {
    do {
      again = false
      for (const note of pending()) {
        try { await write(note) } catch { continue }
        kv.set(QUEUE, JSON.stringify(pending().filter(n => n.id !== note.id)))
      }
    } while (again)
    return !pending().length
  }

  return {
    add,
    pending,
    flush(): Promise<boolean> {
      if (running) again = true
      else running = Promise.resolve().then(run).finally(() => { running = null })
      return running
    },
    setDraft(text: string, lang: Lang) {
      try { kv.set(DRAFT, JSON.stringify({ text, lang })) } catch { /* the text is still on screen */ }
    },
    recoverDraft(): NewNote | null {
      let draft: { text: string; lang: Lang } | null
      try { draft = JSON.parse(kv.get(DRAFT) ?? 'null') } catch { draft = null }
      return draft && add(draft.text, draft.lang)
    },
  }
}
