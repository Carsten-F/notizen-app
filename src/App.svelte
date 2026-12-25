<script lang="ts">
  import { createNoteQueue, localKV, remember, type NewNote } from './lib/queue'
  import { writeNote } from './lib/notes'
  import { configured, supabase } from './lib/supabase'
  import { view } from './lib/view'
  import TabBar, { type Tab } from './lib/ui/TabBar.svelte'
  import Login from './routes/Login.svelte'
  import Notes from './routes/Notes.svelte'
  import Start from './routes/Start.svelte'

  const KNOWN = 'notizen:known-device'
  const windowId = crypto.randomUUID()
  const queue = createNoteQueue(localKV, writeNote, windowId)

  let session = $state<'loading' | 'none' | 'active'>('loading')
  let known = $state(localKV.get(KNOWN) === '1')
  let loginOpen = $state(false)
  let tab = $state<Tab>('start')
  let pending = $state<NewNote[]>(queue.pending())
  /** Lives here so that typed text survives switching tabs. */
  let form = $state({ open: false, text: '', error: '' })
  /** Counts up whenever the list should be loaded again. */
  let refresh = $state(0)

  /** Rescues text that was cut off by closing the app. The lock tells other windows that this one is still open. */
  async function recover() {
    let open: string[] = []
    try {
      void navigator.locks.request(`notizen:${windowId}`, () => new Promise(() => {}))
      open = ((await navigator.locks.query()).held ?? []).map(l => (l.name ?? '').replace('notizen:', ''))
    } catch { /* no Web Locks: treat other windows as closed */ }
    if (queue.recoverDrafts(open).length) sync()
  }
  recover()

  async function sync() {
    pending = queue.pending()
    if (session === 'active') await queue.flush()
    pending = queue.pending()
    refresh++
  }

  supabase.auth.onAuthStateChange((event, s) => {
    const before = session
    session = s ? 'active' : 'none'
    if (s) {
      remember(KNOWN, '1'); known = true; loginOpen = false
      // Not inside the callback: supabase-js holds its auth lock here.
      if (before !== 'active') setTimeout(sync)
    } else if (event === 'SIGNED_OUT' && signingOut) {
      localKV.remove(KNOWN); known = false; tab = 'start'
    }
  })

  let signingOut = false
  async function signOut() {
    signingOut = true
    await supabase.auth.signOut({ scope: 'local' })
    signingOut = false
  }

  const screen = $derived(loginOpen && session !== 'active' ? 'login' : view(session, known))
</script>

<svelte:window ononline={sync} />
<svelte:document onvisibilitychange={() => { if (document.visibilityState === 'visible') sync() }} />

{#if !configured}
  <main class="page"><h1 class="title">Supabase ist nicht eingerichtet</h1>
    <p class="footnote">VITE_SUPABASE_URL und VITE_SUPABASE_ANON_KEY fehlen.</p></main>
{:else if screen === 'splash'}
  <div class="splash" aria-hidden="true"></div>
{:else if screen === 'login'}
  <Login onCancel={known ? () => (loginOpen = false) : undefined} />
{:else}
  {#if tab === 'start'}
    <Start {queue} bind:form waiting={pending.length} signedOut={session === 'none'} onSaved={sync} onLogin={() => (loginOpen = true)} onSignOut={signOut} />
  {:else}
    <Notes {pending} {refresh} signedIn={session === 'active'} />
  {/if}
  <TabBar bind:tab />
{/if}

<style>
  .splash { min-height: 100dvh; }
</style>
