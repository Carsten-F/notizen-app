# Notizen-App – Design für den ersten Prototyp

Stand: 2026-12-25 · Arbeitstitel „Notizen“ · Status: von Carsten freigegeben am 2026-12-25

## 1. Absicht

Carsten will unterwegs oder während anderer Tätigkeiten kurze Notizen und Erinnerungen für später festhalten, ohne tippen oder sortieren zu müssen. Er spricht (oder schreibt) die Notiz, die App legt sie sofort ab, eine KI ordnet sie danach einem Themenbereich zu und stuft die Wichtigkeit ein. Später kann er sich Notizen zu einem Stichwort vorlesen oder mehrere zusammenfassen lassen.

Entscheidend ist: **Erfassen geht mit einem Tipp und hängt nie an der KI.** Fällt die KI oder das Netz aus, ist die Notiz trotzdem sicher.

## 2. Ziele, Nicht-Ziele, Anti-Ziele

**Ziele des Prototyps**

- Notiz per Sprache oder Tastatur erfassen; Sprache Deutsch oder Englisch.
- Notizen nach Bereichen anzeigen, scrollbar, innerhalb des Bereichs nach Wichtigkeit geordnet.
- Notiz öffnen und per Sprache oder Tastatur bearbeiten.
- KI sortiert neue Notizen in Bereiche und setzt die Wichtigkeit.
- Bereiche anlegen, umbenennen, löschen; Notizen von Hand verschieben oder per Befehl verschieben lassen.
- Auf Befehl vorlesen, was zu einem Stichwort notiert ist; auf Befehl mehrere Notizen zusammenfassen.
- Installierbar als PWA auf Desktop und Handy; dieselben Notizen auf allen Geräten.

**Nicht-Ziele (bewusst später)**

- Transkriptionsdienst als zweite Spracherkennung (Schritt nach dem Prototyp, eigener Schlüssel; rückt nur vor, wenn der Test in 7.4 scheitert).
- Benachrichtigungen zum Fälligkeitstermin. Der Termin wird nur angezeigt.
- Mehrere Nutzer, Teilen von Notizen.
- Alte Notizen ohne Netz lesen.
- Anhänge, Fotos, Audioaufnahmen aufbewahren. Gespeichert wird nur Text.

**Anti-Ziele**

- Eine Notiz geht verloren, weil Netz oder KI nicht erreichbar waren.
- Die KI verschiebt oder ändert Notizen auf einen Befehl hin, ohne dass Carsten es vorher sieht.
- Der KI-Schlüssel ist im Browser oder im öffentlichen Repository lesbar.

## 3. Rahmenbedingungen

- GitHub-Account **Carsten-F**, Repository `notizen-app`, öffentlich (Voraussetzung für kostenloses GitHub Pages). Im Code steht nur der öffentliche Supabase-Schlüssel.
- Hosting: GitHub Pages, Auslieferung per GitHub Actions.
- Supabase: eigenes Projekt in Carstens privater Organisation (Gmail-Konto, per Connector verbunden), Region `ap-southeast-1`. Anlegen erst nach Kostenanzeige und Carstens Ja.
- Tarif: Im kostenlosen Tarif pausiert Supabase ein Projekt nach etwa 7 Tagen mit wenig Aktivität (vorher Warn-Mail, Fortsetzen von Hand im Dashboard, Daten bleiben erhalten). Für den Prototyp hingenommen. Solange das Projekt pausiert, verhält sich die App wie ohne Netz: Neue Notizen warten auf dem Gerät.
- Einziger Nutzer ist Carsten. Seine E-Mail-Adresse steht nur in Supabase, nie im öffentlichen Repository, auch nicht in Dokumenten.
- Technik wie in der Bahasa-App: Vite, Svelte 5, TypeScript, `vite-plugin-pwa`, `@supabase/supabase-js`, Tests mit Vitest. Keine weiteren Abhängigkeiten ohne Grund.
- Oberfläche auf Deutsch.

## 4. Betrachtete Wege

| Weg | Beschreibung | Abwägung |
|---|---|---|
| **A – Notizen direkt in Supabase** (gewählt) | Notizen liegen in der Supabase-Datenbank, Login schützt sie. Ohne Netz erfasste Notizen warten in einer Warteschlange auf dem Gerät. | Abgleich zwischen Geräten von Anfang an, kein späterer Datenumzug. Alte Notizen sind ohne Netz nicht lesbar. |
| B – nur auf dem Gerät | Notizen im Browser-Speicher, Supabase nur für Login und KI. | Voll offline, aber Geräte getrennt; Synchronisation später ein eigener, fehleranfälliger Umbau. |
| C – lokal und laufend abgleichen | Beides vollwertig. | Am komfortabelsten, für einen Prototyp zu aufwendig. |

Carsten hat **A** gewählt, weil Supabase ohnehin jetzt eingebunden wird und der Abgleich damit fast nichts extra kostet.

## 5. Was Carsten entschieden hat

- KI mit eigenem Schlüssel; der Schlüssel liegt als Geheimnis in einer Supabase-Funktion, nicht im Browser.
- Spracherkennung des Browsers als Standard; Transkriptionsdienst später über einen zweiten Schlüssel.
- Sprachen: Deutsch und Englisch.
- Wichtigkeit: angesagt oder von der KI aus dem Inhalt geschätzt (Deadlines, Dringlichkeit), von Hand korrigierbar.
- Login nur mit E-Mail.
- Weg A, GitHub Pages.

## 6. Bildschirme

Die Skizzen zeigen Aufbau und Inhalt, nicht das endgültige Aussehen.

### 6.1 Start

```
┌──────────────────────────────┐
│ Notizen            [DE|EN] ⚙ │
│                              │
│                              │
│          ╭────────╮          │
│          │   🎤   │    ⌨     │   großer Sprach-Button, daneben kleiner Tastatur-Button
│          ╰────────╯          │
│                              │
│  „Reifen wechseln bis Fr…“   │   mitlaufender Text während der Aufnahme
│                              │
│  ✓ gespeichert · Auto        │   letzte Notiz mit zugeordnetem Bereich
│                              │
│ [ Start ]        [ Notizen ] │
└──────────────────────────────┘
```

- Tipp auf 🎤 startet die Aufnahme, erneuter Tipp beendet sie und speichert. Leere Aufnahmen werden verworfen.
- Beendet der Browser die Erkennung von selbst (Sprechpause), startet die App sie still neu; erst Carstens zweiter Tipp beendet die Aufnahme. Gelingt der Neustart nicht, wird das bisher Erkannte gespeichert und das Ende sichtbar angezeigt.
- ⌨ öffnet ein Textfeld mit „Speichern“.
- `DE|EN` legt die Erkennungssprache fest; die Wahl bleibt auf dem Gerät gespeichert.
- Nach dem Speichern erscheint die Notiz unten als Bestätigung; sobald die KI fertig ist, steht der Bereich dabei. Tipp darauf öffnet die Notiz.
- Kann der Browser keine Spracherkennung (z. B. Firefox), ist 🎤 ausgegraut mit Hinweis, ⌨ funktioniert.

### 6.2 Notizen

```
┌──────────────────────────────┐
│ Notizen         🎤 Befehl  + │   Befehl: fragen/anweisen · +: neuer Bereich
│ ▾ Eingang (1)                │
│   ○ neue, noch unsortiert    │
│ ▾ Auto (3)                 ✎ │
│   ● Reifen wechseln   bis Fr │   ● hoch
│   ◐ TÜV-Termin               │   ◐ normal
│   ○ Wischwasser              │   ○ niedrig
│ ▸ Farm (5)                 ✎ │
│ ▸ Einkauf (2)              ✎ │
│ [ Start ]        [ Notizen ] │
└──────────────────────────────┘
```

- Bereiche lassen sich auf- und zuklappen, die Liste scrollt als Ganzes.
- Ein Eintrag zeigt Kurztitel, Wichtigkeit und, falls vorhanden, den Termin.
- Reihenfolge im Bereich: Wichtigkeit (hoch zuerst), dann Termin (nächster zuerst), dann neueste zuerst.
- „Eingang“ ist kein echter Bereich, sondern die Sammelstelle für Notizen ohne Bereich. Er wird nur gezeigt, wenn er nicht leer ist, und lässt sich nicht umbenennen oder löschen.
- ✎ am Bereich: umbenennen oder löschen. Beim Löschen wandern die Notizen in den Eingang; sie werden nicht gelöscht.
- Reihenfolge der Bereiche: alphabetisch (Entscheidung des Entwurfs, siehe Abschnitt 11).

### 6.3 Notiz

```
┌──────────────────────────────┐
│ ‹ zurück                  🗑 │
│ Bereich: [ Auto        ▾ ]   │   von Hand verschieben
│ Wichtig: ( hoch | norm | – ) │
│ Termin:  [ Fr 01.01.     ]   │
│ ┌──────────────────────────┐ │
│ │ Reifen wechseln bis      │ │   Text frei editierbar
│ │ Freitag, Werkstatt …     │ │
│ └──────────────────────────┘ │
│  🎤 einsprechen  🔊 vorlesen │
└──────────────────────────────┘
```

- Tippen im Text bearbeitet direkt; Änderungen speichern automatisch beim Verlassen des Feldes.
- 🎤 fügt gesprochenen Text an der Schreibmarke ein; ist Text markiert, ersetzt er ihn; ohne Schreibmarke kommt er ans Ende.
- Bereich, Wichtigkeit und Termin sind von Hand änderbar. Sobald eines davon von Hand geändert wurde, fasst die KI-Sortierung die Notiz nicht mehr an.
- 🗑 löscht nach Rückfrage endgültig.

### 6.4 Befehl

Tipp auf „🎤 Befehl“ im Notizen-Bildschirm nimmt einen gesprochenen Befehl auf (alternativ eintippen). Die Trennung von der Notiz-Aufnahme ist Absicht: So kann nie eine Notiz als Befehl missverstanden werden oder umgekehrt.

Unterstützte Befehle, frei formuliert auf Deutsch oder Englisch:

| Befehl | Beispiel | Ergebnis |
|---|---|---|
| Vorlesen | „Lies vor, was ich zum Traktor notiert habe“ | Passende Notizen werden als Liste gezeigt und vorgelesen. |
| Zusammenfassen | „Fasse meine Notizen zur Ernte zusammen“ | Zusammenfassung wird gezeigt und vorgelesen; Knopf „als Notiz speichern“. |
| Verschieben | „Verschiebe alles zum Traktor nach Farm“ | Vorschau der betroffenen Notizen, Ausführung erst nach „Bestätigen“. |

Findet die KI nichts oder versteht den Befehl nicht, sagt und zeigt die App das. Vorlesen lässt sich jederzeit stoppen.

### 6.5 Anmeldung und Einstellungen

- Anmeldung: E-Mail eingeben, Supabase schickt einen 6-stelligen Code, Code eingeben. (Ein Link statt Code würde auf dem iPhone im Browser statt in der installierten App landen.) Die Sitzung bleibt bestehen, bis man sich abmeldet.
- Dafür muss in Supabase die Mailvorlage „Magic link or OTP“ auf `{{ .Token }}` umgestellt werden (einmalig im Dashboard). Der eingebaute Mailversand von Supabase ist auf wenige Mails pro Stunde begrenzt; für einen Nutzer reicht das.
- Neue Konten sind gesperrt; nur die vorab angelegte Adresse kann sich anmelden.
- Einstellungen (⚙): Erkennungssprache, Vorlese-Stimme und -Tempo, Abmelden.

## 7. Aufbau

```
Browser (PWA, GitHub Pages)
  ├─ Spracherkennung und Vorlesen: Browser-Funktionen (Web Speech API)
  ├─ Warteschlange für Notizen ohne Netz (localStorage)
  └─ supabase-js
        ├─ Auth: E-Mail-Code
        ├─ Datenbank: areas, notes (Zugriff nur auf eigene Zeilen)
        └─ Edge Function „ki“ ── KI-Anbieter (Schlüssel als Supabase-Geheimnis)
```

### 7.1 Daten

**areas**: `id` uuid, `user_id` uuid, `name` text, `created_at`. Name je Nutzer eindeutig (ohne Groß-/Kleinschreibung).

**notes**:

| Spalte | Typ | Bedeutung |
|---|---|---|
| `id` | uuid | wird im Browser erzeugt, damit das Nachreichen aus der Warteschlange nie Doppelte erzeugt |
| `user_id` | uuid | Besitzer |
| `area_id` | uuid, leer erlaubt | leer = Eingang; beim Löschen des Bereichs auf leer gesetzt |
| `text` | text | die Notiz |
| `title` | text, leer erlaubt | Kurztitel von der KI für die Liste; solange leer, zeigt die Liste den Textanfang |
| `importance` | 1–3 | 3 hoch, 2 normal (Standard), 1 niedrig |
| `due_date` | date, leer erlaubt | Termin, falls genannt |
| `lang` | `de` / `en` | Sprache für die Vorlese-Stimme; zuerst aus dem Schalter DE/EN, beim Sortieren von der KI berichtigt |
| `sorted` | boolean | falsch, bis die KI die Notiz sortiert hat **oder** Carsten Bereich, Wichtigkeit oder Termin von Hand geändert hat |
| `created_at`, `updated_at` | Zeit | |

Beide Tabellen mit Row Level Security: lesen und schreiben nur, wo `user_id` dem angemeldeten Nutzer entspricht.

### 7.2 Ablauf beim Erfassen

1. Aufnahme oder Texteingabe endet; die Notiz wird mit neuer `id` sofort in die Warteschlange auf dem Gerät gelegt und als „gespeichert“ angezeigt.
2. Die Warteschlange schreibt nach Supabase (`upsert` über `id`). Ohne Netz bleibt der Eintrag liegen und wird beim nächsten Start oder bei wiederkehrendem Netz nachgereicht; die Startseite zeigt „1 Notiz wartet auf Netz“.
3. Nach erfolgreichem Schreiben ruft die App die Funktion `ki` mit der Aktion `sortieren` auf.
4. Die Funktion setzt Bereich, Kurztitel, Wichtigkeit, Termin und Sprache und markiert die Notiz als `sorted`. Sie schreibt nur, wenn die Notiz in diesem Moment noch `sorted = false` ist; eine Handänderung während der Verarbeitung gewinnt also.
5. Scheitert die KI, bleibt die Notiz unsortiert im Eingang. Beim Öffnen des Notizen-Bildschirms werden unsortierte Notizen erneut zum Sortieren geschickt.

Wird der Text einer Notiz später geändert, wird **nicht** neu sortiert; der Bereich bleibt, wie er ist. Notizen aus einem gelöschten Bereich bleiben im Eingang, bis Carsten sie verschiebt (`sorted = true`), damit die KI den gelöschten Bereich nicht wieder anlegt. Notizen aus den Schritten 1 und 2 werden mit Schritt 3 nachträglich sortiert, außer den von Hand eingeordneten.

Erfassen geht auch mit abgelaufener Sitzung ohne Netz: War das Gerät einmal angemeldet, öffnet die App immer den Start-Bildschirm; ein Hinweis bittet um neue Anmeldung.

### 7.3 Funktion „ki“

Eine Edge Function, nur mit gültiger Anmeldung aufrufbar. Sie liest und schreibt mit den Rechten des angemeldeten Nutzers, sodass die Zugriffsregeln der Datenbank auch hier gelten.

**Aktion `sortieren`** – Eingabe: `note_id`. Die Funktion lädt die Notiz und die Namen aller Bereiche und lässt die KI ein festes JSON liefern:

- Bereich: ein vorhandener, oder ein neuer Name, wenn keiner passt. Neue Bereiche legt die Funktion selbst an. Die KI soll vorhandene Bereiche bevorzugen und neue nur bei klar anderem Thema vorschlagen; Bereichsnamen kurz (ein bis zwei Wörter) und in der Sprache der Notiz.
- Kurztitel: höchstens etwa sechs Wörter, in der Sprache der Notiz.
- Wichtigkeit 1–3: ausdrückliche Ansagen („wichtig“, „dringend“, „urgent“, „nicht eilig“) gehen vor; sonst aus Termin und Dringlichkeit geschätzt; ohne Hinweis 2.
- Termin: nur wenn ein Datum oder Wochentag genannt ist; relative Angaben („bis Freitag“) werden auf das Datum der Notiz bezogen. Dafür schickt die App ihre Zeitzone mit.

- Sprache: `de` oder `en`.

Der Notiztext selbst wird von der KI nicht verändert.

**Aktion `befehl`** – Eingabe: der Befehlstext. Die Funktion gibt der KI den Befehl, alle Bereiche und alle Notizen (ID, Bereich, Text, Wichtigkeit, Termin) und erhält genau eine der Antworten:

- `vorlesen`: Liste von Notiz-IDs, nach Wichtigkeit geordnet, plus ein kurzer Einleitungssatz.
- `zusammenfassen`: Liste der verwendeten Notiz-IDs und der Zusammenfassungstext.
- `verschieben`: Liste von Notiz-IDs und Zielbereich (vorhanden oder neu). **Die Funktion führt nichts aus**; die App zeigt die Vorschau und verschiebt erst nach Bestätigung selbst.
- `unklar`: kurzer Hinweis, was nicht verstanden wurde.

Antworten in der Sprache des Befehls. Die Funktion prüft, dass alle zurückgegebenen IDs wirklich zu den geladenen Notizen gehören, und verwirft andere.

Bekannte Abkürzung: Bei `befehl` gehen alle Notizen an die KI. Für kurze Notizen reicht das bis zu einigen hundert Stück; darüber hinaus braucht es eine Vorauswahl per Suche. Im Code als solche markieren.

**KI-Anbieter:** Annahme des Entwurfs ist Anthropic mit dem Modell `claude-haiku-5-5` (schnell und günstig, für diese Aufgaben ausreichend). Schlüssel und Modellname sind Supabase-Geheimnisse bzw. Einstellungen, nicht fest im Code. Der Anbieter ist offen, bis Carsten sagt, von welchem Anbieter sein Schlüssel ist.

### 7.4 Sprache

- Erkennung: `SpeechRecognition` des Browsers mit `de-DE` oder `en-US` nach Schalter, Zwischenergebnisse werden mitlaufend angezeigt. Chrome, Edge und Safari können das; Firefox nicht.
- **Risiko iPhone:** Ob die Erkennung in einer auf dem Home-Bildschirm installierten App läuft, ist unsicher; die Quellen widersprechen sich (WebKit-Fehler 225298: nicht verfügbar; whatpwacando.today: inzwischen unterstützt). Deshalb kommt in Schritt 1 als Allererstes eine kleine Testseite, die Carsten installiert auf seinem Handy ausprobiert. Funktioniert es dort nicht, rückt der Transkriptionsdienst von „später“ in Schritt 1 vor.
- Vorlesen: `speechSynthesis` des Browsers. Die Stimme richtet sich nach `lang` der Notiz, bei Antworten auf Befehle nach der Sprache der Antwort (liefert die Funktion mit), soweit das Gerät eine passende hat.
- Die Spracherkennung ist hinter einer kleinen Schnittstelle gekapselt (starten, stoppen, Text liefern), damit der Transkriptionsdienst später dazukommen kann, ohne die Bildschirme anzufassen.

### 7.5 Abgleich zwischen Geräten

Beim Öffnen und beim Zurückkehren in die App werden die Notizen neu aus Supabase geladen. Ein Live-Abgleich in Echtzeit ist für einen einzelnen Nutzer nicht nötig. Bei gleichzeitiger Änderung auf zwei Geräten gewinnt die spätere Speicherung.

### 7.6 Fehlerfälle

| Fall | Verhalten |
|---|---|
| Kein Netz beim Erfassen | Notiz in Warteschlange, Hinweis „wartet auf Netz“ |
| KI nicht erreichbar oder Antwort unbrauchbar | Notiz bleibt im Eingang, späterer neuer Versuch |
| Mikrofon verweigert oder nicht vorhanden | klarer Hinweis, Tastatur bleibt nutzbar |
| Sitzung abgelaufen, Netz vorhanden | Hinweis mit Knopf zur Anmeldung, Erfassen bleibt möglich; Warteschlange bleibt erhalten und wird nach der Anmeldung nachgereicht |
| Befehl ohne Netz | Hinweis, dass Befehle Netz brauchen |

## 8. Schritte

Jeder Schritt endet mit einer lauffähigen, auf GitHub Pages veröffentlichten Version, die Carsten ausprobiert, bevor der nächste beginnt.

1. **Gerüst und Erfassen.** Repository und Pages, darauf zuerst die Testseite für die Spracherkennung auf Carstens Handy (siehe 7.4). Dann Supabase-Projekt, Anmeldung per Code, Start-Bildschirm mit Sprache und Tastatur, Warteschlange auf dem Gerät mit Nachreichen, Notizen landen in Supabase und erscheinen in einer einfachen Liste. Installierbar. Noch ohne KI.
2. **Bereiche und Bearbeiten.** Notizen-Bildschirm nach Bereichen, Bereiche anlegen/umbenennen/löschen, Notiz öffnen, per Tastatur oder Sprache bearbeiten, verschieben, Wichtigkeit und Termin setzen, löschen.
3. **KI-Sortierung.** Funktion `ki` mit `sortieren`; Eingang, Kurztitel, Wichtigkeit, Termin.
4. **Befehle.** Vorlesen, Zusammenfassen, Verschieben mit Bestätigung.
5. **Feinschliff.** Hinweise und Fehlerfälle durchgehen, Installation auf Handy und Desktop prüfen und verbessern.

Danach, nicht Teil des Prototyps: Transkriptionsdienst, Termin-Benachrichtigungen.

## 9. Prüfung

- Vitest für die reine Logik: Reihenfolge in der Liste, Warteschlange (Nachreichen, keine Doppelten), Prüfung der KI-Antworten (unbekannte IDs, fehlende Felder).
- Für `sortieren` eine kleine Sammlung von Beispielnotizen auf Deutsch und Englisch mit erwarteter Wichtigkeit und erwartetem Termin, von Hand gegen die echte KI laufen gelassen, bevor Schritt 3 als fertig gilt.
- Spracherkennung und Vorlesen lassen sich nicht automatisch prüfen; sie werden je Schritt auf Carstens Handy und Desktop von Hand ausprobiert.

## 10. Dem Bauenden überlassen

- Aussehen, Farben, Schrift, Symbole, App-Icon.
- Aufteilung in Komponenten und Dateien, Benennungen im Code.
- Genaue Formulierung der KI-Anweisungen.
- Texte der Hinweise und Fehlermeldungen.

## 11. Entscheidungen des Entwurfs (nicht von Carsten bestätigt)

- Wichtigkeit in drei Stufen.
- Befehle über einen eigenen Knopf im Notizen-Bildschirm statt über den Sprach-Button der Startseite.
- Die KI darf neue Bereiche selbst anlegen.
- „Eingang“ als Sammelstelle; Löschen eines Bereichs löscht keine Notizen.
- Notizen lassen sich löschen (endgültig, mit Rückfrage).
- Anmeldung per 6-stelligem Code statt Link.
- Bereiche alphabetisch geordnet.
- Geänderte Notizen werden nicht neu sortiert; eine Handänderung an Bereich, Wichtigkeit oder Termin schaltet die KI-Sortierung für diese Notiz ab.
- Einsprechen beim Bearbeiten fügt ein oder ersetzt Markiertes; gesprochene Änderungsanweisungen („streiche den zweiten Satz“) gibt es im Prototyp nicht.
- Aufnahme läuft über Sprechpausen hinweg, bis Carsten sie beendet.
- Termin wird erkannt und angezeigt, aber es gibt keine Benachrichtigung.
- KI-Anbieter Anthropic, Modell `claude-haiku-5-5` (offen, siehe 7.3).
- Oberfläche nur auf Deutsch.
