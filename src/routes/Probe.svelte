<script lang="ts">
  import { dictationSupported, startDictation, type Dictation, type Lang } from '../lib/dictation'

  let lang = $state<Lang>('de')
  let text = $state('')
  let reason = $state('')
  let running = $state<Dictation | null>(null)
  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  const reasons = { user: 'von dir beendet', denied: 'Mikrofon gesperrt', unavailable: 'Spracherkennung nicht verfügbar', interrupted: 'vom Browser unterbrochen' }

  function toggle() {
    if (running) { running.stop(); return }
    text = ''; reason = ''
    let ended = false
    const d = startDictation({
      lang,
      onText: t => (text = t),
      onEnd: r => { ended = true; text = r.text; reason = reasons[r.reason]; running = null },
    })
    if (!ended) running = d
  }

  function speak() {
    const u = new SpeechSynthesisUtterance(text || (lang === 'de' ? 'Das ist ein Test.' : 'This is a test.'))
    u.lang = lang === 'de' ? 'de-DE' : 'en-US'
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
  }
</script>

<main class="page">
  <h1 class="large-title">Sprachtest</h1>
  <p class="footnote">Installiert: <strong>{installed ? 'ja' : 'nein'}</strong> · Erkennung vorhanden: <strong>{dictationSupported() ? 'ja' : 'nein'}</strong></p>

  <div class="langs" role="group" aria-label="Sprache">
    {#each [['de', 'Deutsch'], ['en', 'English']] as const as [id, label]}
      <button class="btn {lang === id ? 'btn-primary' : 'btn-secondary'}" aria-pressed={lang === id} disabled={!!running} onclick={() => (lang = id)}>{label}</button>
    {/each}
  </div>

  <button class="btn btn-primary btn-block" aria-pressed={!!running} onclick={toggle}>{running ? 'Aufnahme beenden' : 'Aufnahme starten'}</button>
  <p class="text" aria-live="polite">{text || (running ? 'Ich höre zu …' : 'Hier erscheint dein Text.')}</p>
  {#if reason}<p class="footnote">Aufnahme {reason}</p>{/if}
  <button class="btn btn-secondary btn-block" onclick={speak}>Vorlesen</button>
</main>

<style>
  .langs { display: flex; gap: 12px; margin: 20px 0; }
  .langs .btn { flex: 1; }
  .text { min-height: 6em; padding: 16px; border-radius: var(--r-md); background: var(--surface); }
</style>
