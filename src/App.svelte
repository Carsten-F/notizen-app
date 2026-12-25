<script lang="ts">
  import { createNoteQueue, localKV, type NewNote } from './lib/queue'
  import { writeNote } from './lib/notes'
  import { configured, supabase } from './lib/supabase'
  import { view } from './lib/view'
  import TabBar, { type Tab } from './lib/ui/TabBar.svelte'
  import Login from './routes/Login.svelte'
  import Notes from './routes/Notes.svelte'
  import Start from './routes/Start.svelte'

  const KNOWN = 'notizen:known-device'
  const queue = createNoteQueue(localKV, writeNote)

  let session = $state<'loading' | 'none' | 'active'>('loading')
  let known = $state(localKV.get(KNOWN) === '1')
  let loginOpen = $state(false)
  let tab = $state<Tab>('start')
  let pending = $state<NewNote[]>([])
  /** Counts up whenever the list should be loaded again. */
  let refresh = $state(0)

  // Text from a recording that was cut off by closing the app.
  try { queue.recoverDraft() } catch { /* storage full: the draft stays for next time */ }
  pending = queue.pending()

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
      localKV.set(KNOWN, '1'); known = true; loginOpen = false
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
  <Login />
{:else}
  {#if tab === 'start'}
    <Start {queue} waiting={pending.length} signedOut={session === 'none'} onSaved={sync} onLogin={() => (loginOpen = true)} onSignOut={signOut} />
  {:else}
    <Notes {pending} {refresh} signedIn={session === 'active'} />
  {/if}
  <TabBar bind:tab />
{/if}

<style>
  .splash { min-height: 100dvh; }
</style>
