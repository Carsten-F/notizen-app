<script lang="ts">
  import { loadNotes, mergeNotes } from '../lib/notes'
  import type { NewNote } from '../lib/queue'

  let { pending, refresh, signedIn }: { pending: NewNote[]; refresh: number; signedIn: boolean } = $props()

  let remote = $state.raw<NewNote[]>([])
  let status = $state<'loading' | 'ready' | 'failed'>('loading')
  const notes = $derived(mergeNotes(remote, pending))
  const date = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

  let latest = 0
  async function load() {
    const mine = ++latest
    try {
      const rows = await loadNotes()
      if (mine === latest) { remote = rows; status = 'ready' }
    } catch {
      if (mine === latest) status = 'failed'
    }
  }

  $effect(() => { void refresh; if (signedIn) load(); else status = 'failed' })
</script>

<main class="page">
  <h1 class="large-title">Notizen</h1>
  {#if status === 'failed'}
    <div class="failed" role="alert">
      <p>Notizen konnten nicht geladen werden.</p>
      {#if signedIn}<button class="btn btn-secondary" onclick={load}>Erneut versuchen</button>{/if}
    </div>
  {/if}
  {#if notes.length}
    <ul class="group">
      {#each notes as n (n.id)}
        <li class="row">
          <div class="grow">
            <p class="text">{n.text}</p>
            <p class="caption">{date.format(new Date(n.created_at))}{n.pending ? ' · wartet auf Netz' : ''}</p>
          </div>
        </li>
      {/each}
    </ul>
  {:else if status === 'loading'}
    <p class="footnote" aria-busy="true">Lade …</p>
  {:else if status === 'ready'}
    <p class="footnote">Noch keine Notizen. Sprich deine erste auf der Startseite ein.</p>
  {/if}
</main>

<style>
  ul { list-style: none; margin: 20px 0 0; padding: 0; }
  p { margin: 0; }
  .text { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
  .failed { display: grid; gap: 10px; justify-items: start; margin-top: 20px; padding: 14px 16px; border-radius: var(--r-md); background: var(--warning-soft); }
  .footnote { margin-top: 20px; }
</style>
