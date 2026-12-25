# Notizen-App Schritt 1 (Gerüst und Erfassen) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eine installierbare Web-App, in der Carsten nach Anmeldung per E-Mail-Code Notizen einspricht oder tippt; sie landen sicher in Supabase und erscheinen auf allen Geräten in einer einfachen Liste.

**Architecture:** Statische Svelte-App auf GitHub Pages, die direkt mit Supabase spricht (Anmeldung, Datenbank mit Zugriffsregeln). Jede Notiz geht zuerst in eine Warteschlange im `localStorage` und wird von dort nachgereicht. Die Spracherkennung liegt gekapselt in einem Modul, damit später ein Transkriptionsdienst dazukommen kann.

**Tech Stack:** Vite, Svelte 5, TypeScript, vite-plugin-pwa, @supabase/supabase-js, Vitest – Versionen wie in `C:\Users\carst\Projekte\bahasa-app\package.json`.

**Spec:** `docs/superpowers/specs/2026-12-25-notizen-app-design.md` (Schritt 1 aus Abschnitt 8; die Schritte 2–5 bekommen eigene Pläne)

## Global Constraints

- Projektordner `C:\Users\carst\Projekte\notizen-app`; Repository `Carsten-F/notizen-app`, öffentlich. Nie mit dem Account `maxi248` arbeiten.
- Keine E-Mail-Adresse im Repository: weder in Code, Dokumenten noch Commits. Vor dem ersten Commit `git config user.email` im Repo auf die GitHub-noreply-Adresse von Carsten-F setzen.
- Im Code und in der Auslieferung steht nur der öffentliche Supabase-Schlüssel (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
- Supabase-Projekt: Organisation `ziyghdzvczswoktvirkl`, Name `notizen-app`, Region `ap-southeast-1`; Anlegen **erst nach Kostenanzeige und Carstens Ja**. Andere Projekte der Organisation nicht anfassen.
- Keine Abhängigkeiten über die der Bahasa-App hinaus.
- Oberfläche auf Deutsch; Erkennungssprachen `de-DE` und `en-US`.
- Basis-Pfad `/notizen-app/`; `localStorage`-Schlüssel beginnen mit `notizen:`.
- „Vorlage“ meint im Folgenden die gleichnamige Datei in `C:\Users\carst\Projekte\bahasa-app` (nur lesen, dort nichts ändern).

## Review Focus

1. App wird während der Aufnahme geschlossen oder vom System beendet → der bis dahin erkannte Text ist beim nächsten Start als Notiz da (Task 4).
2. App ist in zwei Fenstern offen, beide erfassen → keine Notiz überschreibt die andere (Task 4).
3. Gerätespeicher voll oder gesperrt → sichtbarer Fehler, der Text bleibt auf dem Bildschirm, nie „gespeichert“ (Tasks 4, 7).
4. Sitzung abgelaufen, ohne Netz oder bei pausiertem Supabase-Projekt → Erfassen geht weiter (Task 6).
5. Eine einzelne Notiz wird von Supabase abgelehnt → die übrigen werden trotzdem nachgereicht (Task 4).

## Dateien

| Datei | Aufgabe |
|---|---|
| `package.json`, `tsconfig*.json`, `svelte.config.js`, `vite.config.ts`, `pwa-assets.config.ts`, `index.html`, `.gitignore` | Gerüst nach Vorlage |
| `public/icon.svg` und erzeugte Icons | App-Icon (Mikrofon) |
| `.github/workflows/deploy.yml` | Prüfen, Bauen, Veröffentlichen |
| `src/lib/dictation.ts` | Spracherkennung mit stillem Neustart |
| `src/lib/queue.ts` | Notiz-Typen, Warteschlange, Entwurf |
| `src/lib/supabase.ts` | Verbindung |
| `src/lib/notes.ts` | Notizen schreiben und laden, Liste zusammenführen |
| `src/lib/view.ts` | Welche Ansicht bei welcher Anmeldelage |
| `src/lib/ui/TabBar.svelte`, `Icon.svelte` | Navigation, Symbole |
| `src/routes/Login.svelte`, `Start.svelte`, `Notes.svelte` | Bildschirme |
| `src/routes/Probe.svelte` | Testseite für das Handy, wird in Task 7 entfernt |
| `supabase/migrations/0001_init.sql` | Tabellen und Zugriffsregeln |

---

### Task 1: Gerüst

**Files:** Create: alle Gerüstdateien der Tabelle, `src/main.ts`, `src/App.svelte`, `src/styles/app.css`, `public/icon.svg`

**Interfaces:**
- Produces: `npm run dev|build|check`, `npx vitest run`; CSS-Variablen und Klassen der Vorlage (`btn`, `btn-primary`, `field`, `footnote`, `page`, `title`)

- [ ] **Step 1:** `git init -b main`; noreply-Adresse aus `gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"'` als `user.email` des Repos setzen, `user.name` = `Carsten-F`.
- [ ] **Step 2:** Gerüstdateien aus der Vorlage übernehmen. Ändern: Paketname `notizen-app`; `base`, `scope`, `start_url` = `/notizen-app/`; Manifest `name` und `short_name` = `Notizen`, `description` = `Notizen einsprechen, wiederfinden, vorlesen lassen.`; Titel und Beschreibung in `index.html` ebenso. `App.svelte` zeigt vorerst nur die Überschrift „Notizen“. Aus `app.css` nur Variablen und tatsächlich genutzte Grundklassen übernehmen; Akzentfarbe Blau statt Grün, Kontrast in hell und dunkel mindestens 4,5:1.
- [ ] **Step 3:** `public/icon.svg` zeichnen (Mikrofon auf blauer Fläche, Motiv in den inneren 80 %), dann `npm install` und `npx pwa-assets-generator`.
- [ ] **Step 4:** Run: `npm run check && npm run build` — Expected: 0 Fehler, `dist/manifest.webmanifest` und `dist/sw.js` vorhanden.
- [ ] **Step 5:** `git grep -nE "@(gmail|okapi|nusatani)"` — Expected: keine Treffer. Commit `chore: Gerüst nach Vorlage`.

### Task 2: Spracherkennung

**Files:** Create: `src/lib/dictation.ts` · Test: `src/lib/dictation.test.ts`

**Interfaces:**
- Produces:

```ts
export type Lang = 'de' | 'en'
export type EndReason = 'user' | 'denied' | 'unavailable' | 'interrupted'
export type Dictation = { stop(): void }
export function dictationSupported(): boolean
export function startDictation(opts: {
  lang: Lang
  onText(text: string): void                              // gesamter bisheriger Text, auch vorläufiger
  onEnd(r: { text: string; reason: EndReason }): void     // genau einmal
  Ctor?: RecognitionCtor                                  // für Tests
}): Dictation
```

Regeln: `interimResults = true`; `continuous = true`, außer auf Android (`/Android/` im User-Agent; dort wiederholt Chrome sonst Ergebnisse). `start()` läuft synchron im Aufruf, weil iOS eine Nutzergeste verlangt. Endet eine Sitzung ohne `stop()`, wird ihr Text festgehalten und neu gestartet; Teile werden mit einem Leerzeichen verbunden.

- [ ] **Step 1:** Tests schreiben, mit einer Fake-Klasse nach Muster von `recognize.test.ts` der Vorlage (Hilfen `emit(text)`, `end()`, `error(code)`, statische Liste aller Instanzen bzw. Zähler der `start()`-Aufrufe):

```ts
it('startet nach einer Sprechpause still neu und behält den Text', () => {
  const d = start(); fake.emit('Reifen wechseln'); fake.end()
  fake.emit('bis Freitag'); d.stop(); fake.end()
  expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: 'Reifen wechseln bis Freitag', reason: 'user' })
})
it('no-speech beendet die Aufnahme nicht', () => {
  start(); fake.error('no-speech'); fake.end()
  expect(onEnd).not.toHaveBeenCalled(); expect(fake.starts).toBe(2)
})
it('meldet ein verweigertes Mikrofon', () => {
  start(); fake.error('not-allowed'); fake.end()
  expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: '', reason: 'denied' })
})
it('scheitert der Neustart, bleibt der erkannte Text erhalten', () => {
  start(); fake.emit('Hallo'); fake.end(); fake.error('not-allowed'); fake.end()
  expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: 'Hallo', reason: 'interrupted' })
})
it.each(['service-not-allowed', 'language-not-supported', 'audio-capture', 'network'])('%s heißt nicht verfügbar', code => {
  start(); fake.error(code); fake.end()
  expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: '', reason: 'unavailable' })
})
it('endet auch, wenn der Browser nach stop() kein onend liefert', () => {
  vi.useFakeTimers(); const d = start(); fake.emit('Hallo'); d.stop(); vi.advanceTimersByTime(1500)
  expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: 'Hallo', reason: 'user' })
})
it('gibt nach drei Neustarts auf, die jeweils in unter 300 ms ohne Text und ohne no-speech enden', () => {
  vi.useFakeTimers(); start(); fake.end(); fake.end(); fake.end()
  expect(onEnd).toHaveBeenCalledExactlyOnceWith({ text: '', reason: 'interrupted' })
})
it('setzt die Sprache', () => { start({ lang: 'en' }); expect(fake.lang).toBe('en-US') })
```

Dieselben Fehlercodes mit bereits erkanntem Text ergeben `interrupted` samt Text.

- [ ] **Step 2:** Run: `npx vitest run src/lib/dictation.test.ts` — Expected: FAIL (Modul fehlt).
- [ ] **Step 3:** `dictation.ts` umsetzen.
- [ ] **Step 4:** Gleicher Befehl — Expected: PASS. Commit `feat: Spracherkennung mit stillem Neustart`.

### Task 3: Testseite auf dem Handy – **Entscheidungspunkt**

**Files:** Create: `src/routes/Probe.svelte`, `.github/workflows/deploy.yml` · Modify: `src/App.svelte`

**Interfaces:** Consumes: `startDictation`, `dictationSupported` aus Task 2

- [ ] **Step 1:** `Probe.svelte`: Schalter DE/EN, großer Knopf „Aufnahme“, mitlaufender Text, darunter: installiert ja/nein (`matchMedia('(display-mode: standalone)')` oder `navigator.standalone`), Erkennung vorhanden ja/nein, Beendigungsgrund, ein Knopf „Vorlesen“ (`speechSynthesis`, Text in gewählter Sprache). `App.svelte` zeigt nur diese Seite.
- [ ] **Step 2:** `deploy.yml` aus der Vorlage übernehmen.
- [ ] **Step 3:** Lokal in der Browser-Vorschau öffnen: Seite erscheint, keine Konsolenfehler. Commit `feat: Testseite für Spracherkennung`.
- [ ] **Step 4:** `gh repo create Carsten-F/notizen-app --public --source . --push`; Pages auf Actions stellen: `gh api -X POST repos/Carsten-F/notizen-app/pages -f build_type=workflow`; schlug der erste Lauf deshalb fehl, neu starten.
- [ ] **Step 5:** `https://carsten-f.github.io/notizen-app/` öffnen — Expected: Testseite lädt, Manifest ohne 404.
- [ ] **Step 6: Carsten testet.** Seite am Handy öffnen, zum Home-Bildschirm hinzufügen, **von dort** starten, je einen Satz Deutsch und Englisch mit etwa 5 Sekunden Sprechpause in der Mitte aufnehmen, vorlesen lassen, Ergebnis melden.
  - Text kommt an → weiter mit Task 4.
  - Kommt nicht an → **anhalten**. Der Transkriptionsdienst rückt laut Spezifikation vor; dafür mit Carsten Anbieter klären und den Plan ergänzen. Tasks 4–6 sind davon unabhängig und können weiterlaufen.

### Task 4: Warteschlange und Entwurf

**Files:** Create: `src/lib/queue.ts` · Test: `src/lib/queue.test.ts`

**Interfaces:**
- Consumes: `Lang` aus Task 2
- Produces:

```ts
export type NewNote = { id: string; text: string; lang: Lang; created_at: string }  // created_at: ISO, Zeitpunkt der Aufnahme
export type KV = { get(key: string): string | null; set(key: string, v: string): void; remove(key: string): void }
export const localKV: KV                                  // localStorage; set() wirft bei vollem Speicher
export function createNoteQueue(kv: KV, write: (n: NewNote) => Promise<void>): {
  add(text: string, lang: Lang): NewNote | null           // null bei leerem Text; wirft, wenn Speichern scheitert
  pending(): NewNote[]
  flush(): Promise<boolean>                               // true, wenn nichts mehr wartet
  setDraft(text: string, lang: Lang): void                // Fehler werden geschluckt
  recoverDraft(): NewNote | null                          // Entwurf → Notiz, Entwurf danach weg
}
```

Schlüssel `notizen:queue` und `notizen:draft`. Die Warteschlange hält nichts im Speicher, sondern liest und schreibt bei jedem Zugriff den gespeicherten Stand; so stören sich zwei Fenster nicht. `add` löscht den Entwurf erst nach erfolgreichem Speichern.

- [ ] **Step 1:** Tests mit einem Map-basierten KV:

```ts
it('verwirft leeren Text', () => { expect(q.add('  \n ', 'de')).toBeNull(); expect(q.pending()).toEqual([]) })
it('kürzt Leerraum am Rand', () => { expect(q.add(' Milch ', 'de')!.text).toBe('Milch') })
it('behält Notizen über einen Neustart', () => { q.add('Milch', 'de'); expect(createNoteQueue(kv, write).pending()).toHaveLength(1) })
it('zwei Fenster überschreiben sich nicht', () => {
  const a = createNoteQueue(kv, write), b = createNoteQueue(kv, write)
  a.add('eins', 'de'); b.add('zwei', 'de')
  expect(a.pending().map(n => n.text)).toEqual(['eins', 'zwei'])
})
it('eine abgelehnte Notiz hält die anderen nicht auf', async () => {
  q.add('schlecht', 'de'); q.add('gut', 'de')
  write.mockImplementation(async n => { if (n.text === 'schlecht') throw new Error('nein') })
  expect(await q.flush()).toBe(false); expect(q.pending().map(n => n.text)).toEqual(['schlecht'])
})
it('eine während flush erfasste Notiz geht nicht verloren', async () => {
  q.add('eins', 'de'); write.mockImplementationOnce(async () => { q.add('zwei', 'de') })
  await q.flush(); expect(q.pending().map(n => n.text)).toEqual(['zwei'])
})
it('gleichzeitiges flush schreibt jede Notiz nur einmal', async () => {
  q.add('eins', 'de'); await Promise.all([q.flush(), q.flush()]); expect(write).toHaveBeenCalledTimes(1)
})
it('voller Speicher wirft und behält den Entwurf', () => {
  q.setDraft('wichtig', 'de'); kv.failSet = true
  expect(() => q.add('wichtig', 'de')).toThrow(); kv.failSet = false
  expect(q.recoverDraft()!.text).toBe('wichtig')
})
it('rettet den Entwurf genau einmal', () => {
  q.setDraft('Reifen', 'de'); expect(q.recoverDraft()!.text).toBe('Reifen'); expect(q.recoverDraft()).toBeNull()
  expect(q.pending()).toHaveLength(1)
})
it('beschädigter Speicher bricht den Start nicht ab', () => { kv.set('notizen:queue', '{kaputt'); expect(q.pending()).toEqual([]) })
```

- [ ] **Step 2:** Run: `npx vitest run src/lib/queue.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Umsetzen; IDs mit `crypto.randomUUID()`.
- [ ] **Step 4:** Expected: PASS. Commit `feat: Warteschlange für Notizen`.

### Task 5: Supabase-Projekt und Datenzugriff

**Files:** Create: `supabase/migrations/0001_init.sql`, `src/lib/supabase.ts`, `src/lib/notes.ts` · Test: `src/lib/notes.test.ts`

**Interfaces:**
- Consumes: `NewNote` aus Task 4
- Produces:

```ts
export const configured: boolean; export const supabase: SupabaseClient          // supabase.ts
export type ListedNote = NewNote & { pending: boolean }                         // notes.ts
export async function writeNote(n: NewNote): Promise<void>                      // wirft bei Fehler
export async function loadNotes(): Promise<NewNote[]>
export function mergeNotes(remote: NewNote[], pending: NewNote[]): ListedNote[] // neueste zuerst; bei gleicher id gewinnt remote
```

- [ ] **Step 1:** Kosten über den Supabase-Connector abfragen, Carsten nennen, **auf Ja warten**, dann Projekt anlegen.
- [ ] **Step 2:** Migration schreiben und anwenden: `areas` und `notes` mit allen Spalten aus Spezifikation 7.1. Dazu: `user_id` Standard `auth.uid()`, Fremdschlüssel auf `auth.users` mit `on delete cascade`; `area_id … on delete set null`; `check (length(btrim(text)) > 0)`; `importance` Standard 2, `check between 1 and 3`; `lang check in ('de','en')`; `sorted` Standard `false`; eindeutiger Index auf `(user_id, lower(name))`; Zugriffsregeln je select/insert/update/delete für `authenticated` nach Muster der Vorlage; Trigger, der `updated_at` bei Änderung setzt.
- [ ] **Step 3:** Prüfen: Supabase-Sicherheitshinweise (`get_advisors`, security) ohne Befund zu diesen Tabellen; `curl "$URL/rest/v1/notes?select=id" -H "apikey: $ANON"` liefert `[]` oder einen Rechtefehler, nie Daten.
- [ ] **Step 4:** Tests für `mergeNotes`: neueste zuerst; wartende Notiz trägt `pending: true`; Notiz in beiden Listen erscheint einmal mit `pending: false`. Run — FAIL, umsetzen, PASS.
- [ ] **Step 5:** `supabase.ts` nach Vorlage. `writeNote`: `upsert(n, { onConflict: 'id', ignoreDuplicates: true })`, damit ein Nachreichen nie eine inzwischen bearbeitete Notiz zurücksetzt.
- [ ] **Step 6:** `.env.local` anlegen (nicht im Git) und beide Werte als GitHub-Actions-Variablen setzen (`gh variable set`). Commit `feat: Datenbank und Datenzugriff`.
- [ ] **Step 7: Carsten im Supabase-Dashboard** (Anleitung mit Direktlinks mitgeben):
  1. Authentication → Users → Add user: eigene E-Mail, „Auto confirm“ an.
  2. Authentication → Sign In / Providers: neue Registrierungen aus; Codelänge für E-Mail auf 6.
  3. Email Templates → „Magic link or OTP“: Betreff `Dein Code: {{ .Token }}`, Text `<p>Dein Anmeldecode für Notizen: <strong>{{ .Token }}</strong></p>`.

### Task 6: Anmeldung und App-Rahmen

**Files:** Create: `src/lib/view.ts`, `src/routes/Login.svelte`, `src/lib/ui/TabBar.svelte`, `src/lib/ui/Icon.svelte` · Test: `src/lib/view.test.ts`

**Interfaces:**
- Consumes: `supabase`, `configured` aus Task 5
- Produces: `view(session: 'loading' | 'none' | 'active', knownDevice: boolean): 'splash' | 'login' | 'app'`; `type Tab = 'start' | 'notes'`; Schlüssel `notizen:known-device`

Bei bekanntem Gerät ohne Sitzung öffnet sich immer die App; ein Hinweis „Bitte neu anmelden – deine Notizen warten so lange auf diesem Gerät“ mit Knopf führt zur Anmeldung. Das ersetzt den erzwungenen Anmeldebildschirm aus Spezifikation 7.6, damit Erfassen auch bei pausiertem Supabase-Projekt funktioniert.

- [ ] **Step 1:** Test: `loading`+unbekannt → `splash`; `loading`+bekannt → `app`; `none`+unbekannt → `login`; `none`+bekannt → `app`; `active` → `app`. FAIL, umsetzen, PASS.
- [ ] **Step 2:** `Login.svelte` nach Vorlage mit `shouldCreateUser: false`; Name „Notizen“; die Fehlermeldung für unbekannte Adressen lautet „Diese E-Mail ist nicht freigeschaltet.“ Nach Erfolg `notizen:known-device` setzen; Abmelden entfernt ihn, die Warteschlange bleibt.
- [ ] **Step 3:** `TabBar.svelte` nach Vorlage mit „Start“ und „Notizen“; `Icon.svelte` mit den Symbolen Mikrofon, Tastatur, Liste, Zahnrad.
- [ ] **Step 4:** Run: `npx vitest run && npm run check` — Expected: PASS, 0 Fehler. Commit `feat: Anmeldung per E-Mail-Code`.

### Task 7: Start-Bildschirm

**Files:** Create: `src/routes/Start.svelte` · Modify: `src/App.svelte` · Delete: `src/routes/Probe.svelte`

**Interfaces:** Consumes: Task 2 (`startDictation`), Task 4 (`createNoteQueue`, `localKV`), Task 5 (`writeNote`), Task 6 (`view`, `TabBar`)

- [ ] **Step 1:** `App.svelte` verdrahten: Ansicht über `view`; `recoverDraft()` einmal beim Start; `flush()` bei Anmeldung, nach jedem Erfassen, bei `online` und bei Rückkehr in die App (`visibilitychange`), jeweils nur mit Sitzung.
- [ ] **Step 2:** `Start.svelte` nach Skizze 6.1: Mikrofon-Knopf mindestens 120 px, Tastatur-Knopf mindestens 56 px daneben, Schalter DE/EN (gespeichert unter `notizen:lang`, Standard `de`), Zahnrad mit „Abmelden“. Verhalten:
  - Tipp startet, zweiter Tipp beendet und speichert; jeder Zwischenstand geht in `setDraft`. Wird die App verdeckt, endet die Aufnahme und wird gespeichert.
  - Knopf hat `aria-pressed` und wechselnde Beschriftung „Aufnahme starten“ / „Aufnahme beenden“; laufende Aufnahme ist auch ohne Farbe erkennbar. Bei `prefers-reduced-motion` keine Pulsbewegung.
  - Meldungen: gespeichert `✓ Gespeichert` mit Text; `denied` „Das Mikrofon ist gesperrt. Erlaube es in den Browser-Einstellungen oder tippe die Notiz.“; `unavailable` „Spracherkennung geht hier gerade nicht. Du kannst die Notiz tippen.“; `interrupted` „Aufnahme wurde unterbrochen. Der bisherige Text ist gespeichert.“ (ohne Text: „Aufnahme wurde unterbrochen.“).
  - Wirft `add`: „Nicht gespeichert – der Speicher auf diesem Gerät ist voll oder gesperrt.“ Der Text steht dann im Textfeld.
  - Wartende Notizen: „1 Notiz wartet auf Netz“ / „n Notizen warten auf Netz“; ohne Sitzung der Hinweis aus Task 6.
  - Ohne `dictationSupported()` ist das Mikrofon ausgegraut mit der Meldung zu `unavailable`.
- [ ] **Step 3:** In der Browser-Vorschau prüfen, bei 375 px und Desktop, hell und dunkel: Tippen speichert; mit gesperrtem Netz erscheint der Wartehinweis und verschwindet nach Wiederherstellung; genau eine Zeile in `notes`; bei `setItem`, das wirft, bleibt der Text im Feld.
- [ ] **Step 4:** Run: `npx vitest run && npm run check && npm run build` — Expected: PASS. Commit `feat: Notizen einsprechen und tippen`.

### Task 8: Liste und Abnahme

**Files:** Create: `src/routes/Notes.svelte` · Modify: `src/App.svelte`

**Interfaces:** Consumes: `loadNotes`, `mergeNotes` aus Task 5; `pending()` aus Task 4

- [ ] **Step 1:** `Notes.svelte`: scrollbare Liste aus `mergeNotes`, je Eintrag Textanfang (zwei Zeilen) und Datum mit Uhrzeit, wartende mit „wartet auf Netz“. Laden beim Öffnen und bei Rückkehr in die App. Leer: „Noch keine Notizen. Sprich deine erste auf der Startseite ein.“ Ladefehler: „Notizen konnten nicht geladen werden.“ mit Knopf „Erneut versuchen“; wartende bleiben sichtbar.
- [ ] **Step 2:** Run: `npx vitest run && npm run check && npm run build` — Expected: PASS. Commit `feat: einfache Notizliste`, dann push.
- [ ] **Step 3:** Veröffentlichte Seite prüfen: lädt, keine Konsolenfehler, `git grep` aus Task 1 ohne Treffer, im ausgelieferten JavaScript kein `service_role` oder `sb_secret`.
- [ ] **Step 4: Abnahme durch Carsten:** auf Handy und Desktop installieren und anmelden; am Handy eine deutsche und eine englische Notiz sprechen, eine im Flugmodus tippen; nach dem Einschalten des Netzes stehen alle drei auch am Desktop.
