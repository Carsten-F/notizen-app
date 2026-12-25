<script lang="ts">
  import { onDestroy } from 'svelte'
  import { dictationSupported, startDictation, type Dictation, type EndReason, type Lang } from '../lib/dictation'
  import { localKV, remember, type createNoteQueue } from '../lib/queue'
  import Icon from '../lib/ui/Icon.svelte'

  let { queue, form = $bindable(), waiting, signedOut, onSaved, onLogin, onSignOut }: {
    queue: ReturnType<typeof createNoteQueue>
    form: { open: boolean; text: string; error: string }
    waiting: number
    signedOut: boolean
    onSaved(): void
    onLogin(): void
    onSignOut(): void
  } = $props()

  const UNAVAILABLE = 'Spracherkennung geht hier gerade nicht. Du kannst die Notiz tippen.'
  const canDictate = dictationSupported()

  let lang = $state<Lang>(localKV.get('notizen:lang') === 'en' ? 'en' : 'de')
  let dictation = $state<Dictation | null>(null)
  let live = $state('')
  let saved = $state('')
  let hint = $state(canDictate ? '' : UNAVAILABLE)
  let menu = $state(false)

  function setLang(l: Lang) {
    lang = l
    remember('notizen:lang', l)
  }

  function save(text: string, slot: 'voice' | 'typed'): boolean {
    saved = ''; form.error = ''
    try {
      const note = queue.add(text, lang, slot)
      if (note) { saved = note.text; onSaved() }
      return true
    } catch {
      form.error = 'Nicht gespeichert – der Speicher auf diesem Gerät ist voll oder gesperrt.'
      form.text = form.text.trim() && form.text !== text ? `${form.text}\n${text}` : text; form.open = true
      return false
    }
  }

  function ended({ text, reason }: { text: string; reason: EndReason }) {
    dictation = null; live = ''
    const ok = save(text, 'voice')
    if (reason === 'denied') hint = 'Das Mikrofon ist gesperrt. Erlaube es in den Browser-Einstellungen oder tippe die Notiz.'
    else if (reason === 'unavailable') hint = UNAVAILABLE
    else if (reason === 'interrupted') hint = !text ? 'Aufnahme wurde unterbrochen.' : ok ? 'Aufnahme wurde unterbrochen. Der bisherige Text ist gespeichert.' : ''
  }

  function toggle() {
    if (dictation) { dictation.stop(); return }
    form.open = false; form.error = ''; saved = ''; hint = ''; live = ''
    let over = false
    const d = startDictation({
      lang,
      onText: t => { live = t; queue.setDraft(t, lang) },
      onEnd: r => { over = true; ended(r) },
    })
    if (!over) dictation = d
  }

  function submit(ev: SubmitEvent) {
    ev.preventDefault()
    if (!form.text.trim() || !save(form.text, 'typed')) return
    form.text = ''; form.open = false
    // A recording that could not be saved ended up in this field, so its draft is covered now.
    queue.setDraft('', lang)
  }

  const focus = (el: HTMLElement) => { el.focus() }
  onDestroy(() => dictation?.stop())
</script>

<svelte:document onvisibilitychange={() => { if (document.visibilityState === 'hidden') dictation?.stop() }} />

<main class="page start">
  <header>
    <h1 class="large-title">Notizen</h1>
    <div class="langs" role="group" aria-label="Sprache der Aufnahme">
      {#each [['de', 'DE', 'Deutsch'], ['en', 'EN', 'Englisch']] as const as [id, short, name]}
        <button aria-pressed={lang === id} aria-label={name} disabled={!!dictation} onclick={() => setLang(id)}>{short}</button>
      {/each}
    </div>
    <button class="icon-btn" aria-label="Einstellungen" aria-expanded={menu} onclick={() => (menu = !menu)}><Icon name="gear" /></button>
  </header>
  {#if menu}<button class="btn btn-secondary btn-block" onclick={onSignOut}>Abmelden</button>{/if}

  {#if signedOut}
    <div class="notice">
      <p>Bitte neu anmelden – deine Notizen warten so lange auf diesem Gerät.</p>
      <button class="btn btn-secondary" onclick={onLogin}>Anmelden</button>
    </div>
  {/if}

  <div class="center">
    <div class="buttons">
      <button class={['mic', { on: !!dictation }]} disabled={!canDictate} aria-pressed={!!dictation}
        aria-label={dictation ? 'Aufnahme beenden' : 'Aufnahme starten'} onclick={toggle}>
        <Icon name={dictation ? 'stop' : 'mic'} size={64} />
      </button>
      <button class="kbd" aria-label="Notiz tippen" aria-expanded={form.open} disabled={!!dictation} onclick={() => (form.open = !form.open)}>
        <Icon name="keyboard" size={28} />
      </button>
    </div>
    <p class="footnote">{dictation ? 'Tippen zum Beenden' : canDictate ? 'Tippen und sprechen' : ''}</p>
  </div>

  {#if form.open}
    <form onsubmit={submit}>
      <label class="visually-hidden" for="typed">Notiz</label>
      <textarea id="typed" class="field" rows="4" placeholder="Notiz tippen …" bind:value={form.text} oninput={() => queue.setDraft(form.text, lang, 'typed')} {@attach focus}></textarea>
      <button class="btn btn-primary btn-block" disabled={!form.text.trim()}>Speichern</button>
    </form>
  {/if}

  {#if dictation}<p class="live">{live || 'Ich höre zu …'}</p>{/if}
  <div role="status">
    {#if saved}<p class="saved"><strong>✓ Gespeichert</strong> {saved}</p>{/if}
    {#if hint}<p class="notice">{hint}</p>{/if}
    {#if waiting && !signedOut}<p class="footnote waiting">{waiting === 1 ? '1 Notiz wartet' : `${waiting} Notizen warten`} auf Netz</p>{/if}
  </div>
  {#if form.error}<p class="notice error" role="alert">{form.error}</p>{/if}
</main>

<style>
  .start { display: flex; flex-direction: column; gap: 16px; min-height: 100dvh; }
  header { display: flex; align-items: center; gap: 12px; }
  header h1 { flex: 1; }
  .langs { display: flex; padding: 2px; border-radius: 22px; background: var(--fill); }
  .langs button { min-width: 44px; height: 40px; border: 0; border-radius: 20px; background: none; font-weight: 600; font-size: 0.875rem; }
  .langs button[aria-pressed='true'] { background: var(--accent); color: var(--on-accent); }
  .center { flex: 1; display: grid; place-content: center; justify-items: center; gap: 12px; min-height: 200px; }
  .center p { margin: 0; min-height: 1.4em; }
  /* The empty first column keeps the large button centred. */
  .buttons { display: grid; grid-template-columns: 60px auto 60px; align-items: center; gap: 20px; }
  .mic, .kbd { display: grid; place-items: center; border: 0; border-radius: 50%; transition: transform var(--dur-fast) var(--ease-out); }
  .mic { grid-column: 2; width: 148px; height: 148px; background: var(--accent); color: var(--on-accent); box-shadow: 0 12px 32px color-mix(in srgb, var(--accent) 35%, transparent); }
  .kbd { width: 60px; height: 60px; background: var(--accent-soft); color: var(--accent); }
  .mic:active, .kbd:active { transform: scale(0.95); }
  .mic:disabled, .kbd:disabled { opacity: 0.35; }
  .mic.on { background: var(--danger); color: var(--bg); animation: pulse 1.6s ease-in-out infinite; }
  @keyframes pulse { 50% { box-shadow: 0 0 0 18px var(--danger-soft); } }
  form { display: grid; gap: 12px; }
  textarea { padding-block: 12px; resize: vertical; }
  .live, .saved, .notice { margin: 0 0 8px; padding: 14px 16px; border-radius: var(--r-md); background: var(--surface); overflow-wrap: anywhere; }
  .notice { background: var(--warning-soft); }
  .notice p { margin: 0 0 10px; }
  .error { background: var(--danger-soft); color: var(--danger); }
  .waiting { text-align: center; }
</style>
