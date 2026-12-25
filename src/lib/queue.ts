import type { Lang } from './dictation'

/** created_at is the moment of capture, not of upload. */
export type NewNote = { id: string; text: string; lang: Lang; created_at: string }
export type KV = { get(key: string): string | null; set(key: string, v: string): void; remove(key: string): void; keys(): string[] }

// set() throws when storage is full or blocked; callers must not report "saved" then.
export const localKV: KV = {
  get: key => { try { return localStorage.getItem(key) } catch { return null } },
  set: (key, v) => localStorage.setItem(key, v),
  remove: key => { try { localStorage.removeItem(key) } catch { /* nothing stored either */ } },
  keys: () => { try { return Object.keys(localStorage) } catch { return [] } },
}

/** For preferences only: losing one must never stop the app. */
export function remember(key: string, v: string) {
  try { localKV.set(key, v) } catch { /* forgotten at next start */ }
}

const QUEUE = 'notizen:queue'
const DRAFT = 'notizen:draft:'

type Slot = 'voice' | 'typed'

/** Reads and writes storage on every access and caches nothing, so two open windows do not overwrite each other. */
export function createNoteQueue(kv: KV, write: (n: NewNote) => Promise<void>, windowId: string = crypto.randomUUID()) {
  const draftKey = (slot: Slot) => `${DRAFT}${windowId}:${slot}`
  let running: Promise<boolean> | null = null
  let again = false

  function pending(): NewNote[] {
    try { return JSON.parse(kv.get(QUEUE) ?? '[]') } catch { return [] }
  }

  function add(text: string, lang: Lang, slot: Slot = 'voice'): NewNote | null {
    const trimmed = text.trim()
    if (!trimmed) return null
    const note = { id: crypto.randomUUID(), text: trimmed, lang, created_at: new Date().toISOString() }
    kv.set(QUEUE, JSON.stringify([...pending(), note]))
    kv.remove(draftKey(slot))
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
    setDraft(text: string, lang: Lang, slot: Slot = 'voice') {
      if (!text.trim()) return kv.remove(draftKey(slot))
      try { kv.set(draftKey(slot), JSON.stringify({ text, lang })) } catch { /* the text is still on screen */ }
    },
    /** Turns text left behind by closed windows into notes; drafts of windows still open stay untouched. */
    recoverDrafts(openWindows: string[]): NewNote[] {
      const recovered: NewNote[] = []
      for (const key of kv.keys()) {
        if (!key.startsWith(DRAFT)) continue
        const owner = key.slice(DRAFT.length).split(':')[0]
        if (owner === windowId || openWindows.includes(owner)) continue
        try {
          const draft: { text: string; lang: Lang } = JSON.parse(kv.get(key) ?? 'null')
          const note = add(draft.text, draft.lang)
          if (note) recovered.push(note)
          kv.remove(key)
        } catch { /* storage full: the draft stays for next time */ }
      }
      return recovered
    },
  }
}
