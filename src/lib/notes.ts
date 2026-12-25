import type { NewNote } from './queue'
import { supabase } from './supabase'

export type ListedNote = NewNote & { pending: boolean }

export async function writeNote(n: NewNote): Promise<void> {
  // ignoreDuplicates: a repeated upload must never reset a note that was edited meanwhile.
  const { error } = await supabase.from('notes').upsert(n, { onConflict: 'id', ignoreDuplicates: true })
  if (error) throw new Error(error.message)
}

// shortcut: Supabase returns at most 1000 rows, load in pages once there are more notes.
export async function loadNotes(): Promise<NewNote[]> {
  const { data, error } = await supabase.from('notes').select('id, text, lang, created_at').order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data as NewNote[]
}

/** Newest first; a note that is already stored counts as stored even if it is still queued. */
export function mergeNotes(remote: NewNote[], pending: NewNote[]): ListedNote[] {
  const stored = new Set(remote.map(n => n.id))
  return [
    ...remote.map(n => ({ ...n, pending: false })),
    ...pending.filter(n => !stored.has(n.id)).map(n => ({ ...n, pending: true })),
  ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
}
