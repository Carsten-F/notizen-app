export type Lang = 'de' | 'en'
export type EndReason = 'user' | 'denied' | 'unavailable' | 'interrupted'
export type Dictation = { stop(): void }

type Recognition = {
  lang: string; interimResults: boolean; continuous: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void; stop(): void
}
type RecognitionCtor = new () => Recognition

function recognitionImpl(): RecognitionCtor | undefined {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export const dictationSupported = () => Boolean(recognitionImpl())

const LOCALE: Record<Lang, string> = { de: 'de-DE', en: 'en-US' }
const FATAL = ['service-not-allowed', 'language-not-supported', 'audio-capture', 'network']
const join = (a: string, b: string) => `${a} ${b}`.replace(/\s+/g, ' ').trim()

/** Listens until stop(). Browsers end recognition after a pause, so every session that ends early is silently restarted. */
export function startDictation({ lang, onText, onEnd, Ctor = recognitionImpl() }: {
  lang: Lang
  onText(text: string): void
  onEnd(r: { text: string; reason: EndReason }): void
  Ctor?: RecognitionCtor
}): Dictation {
  let kept = ''
  let session = ''
  let stopped = false
  let done = false
  let emptyEnds = 0
  let current: Recognition | undefined

  function finish(reason: EndReason) {
    if (done) return
    done = true
    const text = join(kept, session)
    onEnd({ text, reason: stopped ? 'user' : text ? 'interrupted' : reason })
  }

  function listen() {
    if (!Ctor) return finish('unavailable')
    const rec = current = new Ctor()
    const startedAt = Date.now()
    let silent = false
    rec.lang = LOCALE[lang]
    rec.interimResults = true
    // Chrome on Android repeats earlier results in continuous mode.
    rec.continuous = !(typeof navigator !== 'undefined' && /Android/.test(navigator.userAgent))
    rec.onresult = e => {
      if (done || rec !== current) return
      session = Array.from(e.results, r => r[0]?.transcript ?? '').join(' ')
      onText(join(kept, session))
    }
    rec.onerror = e => {
      if (rec !== current) return
      if (e.error === 'not-allowed') finish('denied')
      else if (e.error === 'aborted') finish('interrupted')
      else if (FATAL.includes(e.error)) finish('unavailable')
      else if (e.error === 'no-speech') silent = true
    }
    rec.onend = () => {
      if (done || rec !== current) return
      if (stopped) return finish('user')
      emptyEnds = !session && !silent && Date.now() - startedAt < 300 ? emptyEnds + 1 : 0
      kept = join(kept, session)
      session = ''
      if (emptyEnds >= 3) finish('interrupted')
      else listen()
    }
    try { rec.start() } catch { finish('unavailable') }
  }

  listen()
  return {
    stop() {
      if (done || stopped) return
      stopped = true
      try { current?.stop() } catch { /* already stopped */ }
      // Some browsers never fire onend after stop().
      setTimeout(() => finish('user'), 1500)
    },
  }
}
